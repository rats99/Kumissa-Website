import "server-only";
import { and, eq, gt, lte, ne, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { products, stockMovements, stockReservations } from "@/db/schema";
import { env } from "./env";

/**
 * Inventory rules — the only module allowed to change `products.stock`.
 *
 *  1. `stock` is the number of pieces physically on hand.
 *  2. When a customer starts paying, their pieces are *held* (a reservation)
 *     for a short time so nobody else can buy them mid-payment.
 *  3. `stock` is only reduced once Paystack confirms the payment, in the same
 *     database transaction that marks the order as paid.
 *  4. Every change is recorded in `stock_movements`.
 *
 * All callers run inside an IMMEDIATE transaction, which SQLite serialises, so
 * two customers can never both take the last piece.
 */

export class InsufficientStockError extends Error {
  constructor(
    public productId: string,
    public productName: string,
    public available: number,
  ) {
    super(
      available <= 0
        ? `${productName} has just sold out.`
        : `Only ${available} of ${productName} ${available === 1 ? "is" : "are"} still available.`,
    );
    this.name = "InsufficientStockError";
  }
}

/** Pieces available to buy, optionally ignoring one order's own hold. */
export async function getAvailable(tx: Tx | typeof db, productId: string, ignoreOrderId?: string) {
  const [product] = await tx
    .select({ stock: products.stock, name: products.name, isActive: products.isActive })
    .from(products)
    .where(eq(products.id, productId));
  if (!product) return { available: 0, stock: 0, name: "This piece", isActive: false };
  const [held] = await tx
    .select({ quantity: sql<number>`COALESCE(SUM(${stockReservations.quantity}), 0)` })
    .from(stockReservations)
    .where(
      and(
        eq(stockReservations.productId, productId),
        gt(stockReservations.expiresAt, new Date()),
        ignoreOrderId ? ne(stockReservations.orderId, ignoreOrderId) : undefined,
      ),
    );
  return { ...product, available: Math.max(0, product.stock - Number(held?.quantity ?? 0)) };
}

/** Hold stock for an order that is about to go to payment. Throws if unavailable. */
export async function reserveStock(tx: Tx, orderId: string, lines: { productId: string; quantity: number }[]) {
  await tx.delete(stockReservations).where(lte(stockReservations.expiresAt, new Date()));
  const expiresAt = new Date(Date.now() + env.reservationMinutes * 60_000);
  for (const [productId, quantity] of totalsByProduct(lines)) {
    const { available, name, isActive } = await getAvailable(tx, productId);
    if (!isActive || available < quantity) throw new InsufficientStockError(productId, name, isActive ? available : 0);
    await tx.insert(stockReservations).values({ orderId, productId, quantity, expiresAt });
  }
}

export async function releaseReservations(tx: Tx | typeof db, orderId: string) {
  await tx.delete(stockReservations).where(eq(stockReservations.orderId, orderId));
}

/**
 * Permanently deduct an order's pieces after confirmed payment.
 * Returns false (and changes nothing) if the pieces are no longer there —
 * which can only happen when payment arrives after the hold has lapsed.
 */
export async function commitSale(tx: Tx, orderId: string, lines: { productId: string | null; quantity: number }[]) {
  const totals = totalsByProduct(lines.filter((l): l is { productId: string; quantity: number } => !!l.productId));
  for (const [productId, quantity] of totals) {
    const { available } = await getAvailable(tx, productId, orderId);
    if (available < quantity) return false;
  }
  for (const [productId, quantity] of totals) {
    const [row] = await tx
      .update(products)
      .set({ stock: sql`${products.stock} - ${quantity}` })
      .where(eq(products.id, productId))
      .returning({ stock: products.stock });
    await tx.insert(stockMovements).values({ productId, delta: -quantity, stockAfter: row.stock, reason: "sale", orderId });
  }
  await releaseReservations(tx, orderId);
  return true;
}

/** Put an order's pieces back on the shelf (cancelled or refunded after payment). */
export async function restockOrder(tx: Tx, orderId: string, lines: { productId: string | null; quantity: number }[]) {
  const totals = totalsByProduct(lines.filter((l): l is { productId: string; quantity: number } => !!l.productId));
  for (const [productId, quantity] of totals) {
    const [row] = await tx
      .update(products)
      .set({ stock: sql`${products.stock} + ${quantity}` })
      .where(eq(products.id, productId))
      .returning({ stock: products.stock });
    if (row) {
      await tx.insert(stockMovements).values({ productId, delta: quantity, stockAfter: row.stock, reason: "refund_restock", orderId });
    }
  }
}

/** Admin sets the number of pieces on hand. */
export async function setStock(tx: Tx, productId: string, newStock: number, reason: "initial" | "admin_adjustment") {
  const [before] = await tx.select({ stock: products.stock }).from(products).where(eq(products.id, productId));
  if (!before || before.stock === newStock) return;
  await tx.update(products).set({ stock: newStock }).where(eq(products.id, productId));
  await tx.insert(stockMovements).values({ productId, delta: newStock - before.stock, stockAfter: newStock, reason });
}

function totalsByProduct(lines: { productId: string; quantity: number }[]) {
  const totals = new Map<string, number>();
  for (const line of lines) totals.set(line.productId, (totals.get(line.productId) ?? 0) + line.quantity);
  return totals;
}
