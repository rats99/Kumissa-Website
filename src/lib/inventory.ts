import "server-only";
import { and, eq, gt, inArray, lte, ne, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { products, productStock, stockMovements, stockReservations } from "@/db/schema";
import { env } from "./env";

/**
 * Inventory rules — the only module allowed to change stock.
 *
 *  1. Stock is counted per size (`product_stock`). A product's total
 *     (`products.stock`) is always the sum of its sizes: 2 × M + 2 × L = 4.
 *  2. When a customer starts paying, their pieces are *held* (a reservation)
 *     for a short time so nobody else can buy them mid-payment.
 *  3. Stock is only reduced once Paystack confirms the payment, in the same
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
    public size: string,
    public available: number,
  ) {
    super(
      available <= 0
        ? `${productName} in size ${size} has just sold out.`
        : `Only ${available} of ${productName} in size ${size} ${available === 1 ? "is" : "are"} still available.`,
    );
    this.name = "InsufficientStockError";
  }
}

type Line = { productId: string; size: string; quantity: number };
type OrderLine = { productId: string | null; size: string; quantity: number };

/** Pieces of one size available to buy, optionally ignoring one order's own hold. */
export async function getAvailable(tx: Tx | typeof db, productId: string, size: string, ignoreOrderId?: string) {
  const [product] = await tx.select({ name: products.name, isActive: products.isActive }).from(products).where(eq(products.id, productId));
  if (!product) return { available: 0, name: "This piece", isActive: false };
  const [row] = await tx
    .select({ quantity: productStock.quantity })
    .from(productStock)
    .where(and(eq(productStock.productId, productId), eq(productStock.size, size)));
  const [held] = await tx
    .select({ quantity: sql<number>`COALESCE(SUM(${stockReservations.quantity}), 0)` })
    .from(stockReservations)
    .where(
      and(
        eq(stockReservations.productId, productId),
        eq(stockReservations.size, size),
        gt(stockReservations.expiresAt, new Date()),
        ignoreOrderId ? ne(stockReservations.orderId, ignoreOrderId) : undefined,
      ),
    );
  return { ...product, available: Math.max(0, (row?.quantity ?? 0) - Number(held?.quantity ?? 0)) };
}

/** Available pieces per size for a set of products: { productId: { M: 2, L: 2 } }. */
export async function getSizeAvailability(productIds: string[]): Promise<Map<string, Record<string, number>>> {
  const result = new Map<string, Record<string, number>>();
  if (productIds.length === 0) return result;
  const [rows, held] = await Promise.all([
    db.select().from(productStock).where(inArray(productStock.productId, productIds)),
    db
      .select({ productId: stockReservations.productId, size: stockReservations.size, quantity: sql<number>`SUM(${stockReservations.quantity})` })
      .from(stockReservations)
      .where(and(inArray(stockReservations.productId, productIds), gt(stockReservations.expiresAt, new Date())))
      .groupBy(stockReservations.productId, stockReservations.size),
  ]);
  for (const row of rows) {
    const sizes = result.get(row.productId) ?? {};
    const reserved = Number(held.find((h) => h.productId === row.productId && h.size === row.size)?.quantity ?? 0);
    sizes[row.size] = Math.max(0, row.quantity - reserved);
    result.set(row.productId, sizes);
  }
  return result;
}

/** Hold stock for an order that is about to go to payment. Throws if unavailable. */
export async function reserveStock(tx: Tx, orderId: string, lines: Line[]) {
  await tx.delete(stockReservations).where(lte(stockReservations.expiresAt, new Date()));
  const expiresAt = new Date(Date.now() + env.reservationMinutes * 60_000);
  for (const { productId, size, quantity } of totals(lines)) {
    const { available, name, isActive } = await getAvailable(tx, productId, size);
    if (!isActive || available < quantity) throw new InsufficientStockError(productId, name, size, isActive ? available : 0);
    await tx.insert(stockReservations).values({ orderId, productId, size, quantity, expiresAt });
  }
}

export async function releaseReservations(tx: Tx | typeof db, orderId: string) {
  await tx.delete(stockReservations).where(eq(stockReservations.orderId, orderId));
}

/** Change one size's quantity and keep the product total in step. */
async function adjust(tx: Tx, productId: string, size: string, delta: number, reason: (typeof stockMovements.reason.enumValues)[number], orderId?: string) {
  if (delta === 0) return;
  await tx
    .insert(productStock)
    .values({ productId, size, quantity: Math.max(0, delta) })
    .onConflictDoUpdate({ target: [productStock.productId, productStock.size], set: { quantity: sql`${productStock.quantity} + ${delta}` } });
  const total = await syncTotal(tx, productId);
  await tx.insert(stockMovements).values({ productId, size, delta, stockAfter: total, reason, orderId });
}

async function syncTotal(tx: Tx, productId: string) {
  const [sum] = await tx
    .select({ total: sql<number>`COALESCE(SUM(${productStock.quantity}), 0)` })
    .from(productStock)
    .where(eq(productStock.productId, productId));
  const total = Number(sum?.total ?? 0);
  await tx.update(products).set({ stock: total }).where(eq(products.id, productId));
  return total;
}

/**
 * Permanently deduct an order's pieces after confirmed payment.
 * Returns false (and changes nothing) if the pieces are no longer there —
 * which can only happen when payment arrives after the hold has lapsed.
 */
export async function commitSale(tx: Tx, orderId: string, lines: OrderLine[]) {
  const wanted = totals(lines.filter((l): l is Line => !!l.productId));
  for (const { productId, size, quantity } of wanted) {
    const { available } = await getAvailable(tx, productId, size, orderId);
    if (available < quantity) return false;
  }
  for (const { productId, size, quantity } of wanted) await adjust(tx, productId, size, -quantity, "sale", orderId);
  await releaseReservations(tx, orderId);
  return true;
}

/** Put an order's pieces back on the shelf (cancelled or refunded after payment). */
export async function restockOrder(tx: Tx, orderId: string, lines: OrderLine[]) {
  for (const { productId, size, quantity } of totals(lines.filter((l): l is Line => !!l.productId))) {
    const [exists] = await tx.select({ id: products.id }).from(products).where(eq(products.id, productId));
    if (exists) await adjust(tx, productId, size, quantity, "refund_restock", orderId);
  }
}

/**
 * Admin sets the pieces on hand for every size of a product. Sizes that are
 * no longer listed are removed.
 */
export async function setSizeStock(tx: Tx, productId: string, sizeStock: { size: string; quantity: number }[], reason: "initial" | "admin_adjustment") {
  const existing = await tx.select().from(productStock).where(eq(productStock.productId, productId));
  const before = new Map(existing.map((r) => [r.size, r.quantity]));
  for (const row of existing) {
    if (!sizeStock.some((s) => s.size === row.size)) {
      if (row.quantity) await adjust(tx, productId, row.size, -row.quantity, reason);
      await tx.delete(productStock).where(and(eq(productStock.productId, productId), eq(productStock.size, row.size)));
    }
  }
  for (const { size, quantity } of sizeStock) {
    if (!before.has(size)) await tx.insert(productStock).values({ productId, size, quantity: 0 }).onConflictDoNothing();
    await adjust(tx, productId, size, quantity - (before.get(size) ?? 0), reason);
  }
  await syncTotal(tx, productId);
}

function totals(lines: Line[]): Line[] {
  const map = new Map<string, Line>();
  for (const line of lines) {
    const key = `${line.productId}\u0000${line.size}`;
    const current = map.get(key);
    if (current) current.quantity += line.quantity;
    else map.set(key, { ...line });
  }
  return [...map.values()];
}
