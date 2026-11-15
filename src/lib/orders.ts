import "server-only";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import {
  cartItems,
  orderEvents,
  orderItems,
  orders,
  productImages,
  products,
  type OrderStatus,
} from "@/db/schema";
import { randomToken } from "./auth";
import { sendOrderConfirmation, sendOrderShipped } from "./email";
import { commitSale, InsufficientStockError, releaseReservations, reserveStock, restockOrder } from "./inventory";
import type { PaystackTransaction } from "./paystack";
import type { ShippingOption } from "./shipping";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Pending payment",
  paid: "Paid",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export class CheckoutError extends Error {}

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
function orderNumber() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return "KM-" + [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

export type CheckoutCustomer = {
  userId: string | null;
  email: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postalCode: string | null;
  country: string;
  note: string | null;
};

/**
 * Step 1 of payment: turn the cart into a pending order.
 *
 * Runs in one IMMEDIATE transaction: prices are re-read from the database
 * (never trusted from the browser), availability is checked, and the pieces
 * are held for this customer while they pay.
 */
export async function createPendingOrder(cartId: string, customer: CheckoutCustomer, shipping: ShippingOption) {
  return db.transaction(
    async (tx) => {
      const lines = await tx
        .select({
          productId: products.id,
          name: products.name,
          slug: products.slug,
          sku: products.sku,
          price: products.price,
          isActive: products.isActive,
          size: cartItems.size,
          colour: cartItems.colour,
          quantity: cartItems.quantity,
          imageUrl: sql<string | null>`(SELECT url FROM ${productImages} WHERE ${productImages.productId} = ${products.id} ORDER BY ${productImages.position} LIMIT 1)`,
        })
        .from(cartItems)
        .innerJoin(products, eq(products.id, cartItems.productId))
        .where(eq(cartItems.cartId, cartId));
      if (lines.length === 0) throw new CheckoutError("Your bag is empty.");
      const inactive = lines.find((l) => !l.isActive);
      if (inactive) throw new InsufficientStockError(inactive.productId, inactive.name, inactive.size, 0);

      // A customer who comes back from the payment page and checks out again
      // must not be blocked by their own earlier hold.
      await supersedePendingOrders(tx, cartId);

      const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
      const number = orderNumber();
      const [order] = await tx
        .insert(orders)
        .values({
          number,
          accessToken: randomToken(24),
          cartId,
          ...customer,
          shippingCode: shipping.code,
          shippingName: shipping.name,
          shippingAmount: shipping.price,
          subtotal,
          total: subtotal + shipping.price,
          // Paystack references may only contain alphanumerics, "-", "." and "=".
          paymentReference: `${number}-${Date.now().toString(36)}`,
        })
        .returning();

      await tx.insert(orderItems).values(
        lines.map((l) => ({
          orderId: order.id,
          productId: l.productId,
          productName: l.name,
          productSlug: l.slug,
          sku: l.sku,
          size: l.size,
          colour: l.colour,
          unitPrice: l.price,
          quantity: l.quantity,
          imageUrl: l.imageUrl,
        })),
      );
      await reserveStock(tx, order.id, lines);
      await tx.insert(orderEvents).values({ orderId: order.id, type: "created", note: "Order created, awaiting payment." });
      return order;
    },
    { behavior: "immediate" },
  );
}

async function supersedePendingOrders(tx: Tx, cartId: string) {
  const stale = await tx
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.cartId, cartId), eq(orders.status, "pending_payment"), eq(orders.paymentStatus, "unpaid")));
  for (const { id } of stale) {
    await releaseReservations(tx, id);
    await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, id));
    await tx.insert(orderEvents).values({ orderId: id, type: "cancelled", note: "Replaced by a newer checkout attempt." });
  }
}

/** Housekeeping: unpaid orders older than a day are cancelled (their holds lapsed long ago). */
export async function cancelAbandonedOrders() {
  const cutoff = new Date(Date.now() - 24 * 3_600_000);
  const stale = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.status, "pending_payment"), lt(orders.createdAt, cutoff)));
  for (const { id } of stale) {
    await db.transaction(async (tx) => {
      await releaseReservations(tx, id);
      await tx.update(orders).set({ status: "cancelled" }).where(and(eq(orders.id, id), eq(orders.status, "pending_payment")));
      await tx.insert(orderEvents).values({ orderId: id, type: "cancelled", note: "Payment was never completed." });
    });
  }
}

export type PaymentOutcome = "paid" | "already_paid" | "not_successful" | "mismatch" | "not_found";

/**
 * Step 2 of payment: apply a transaction that Paystack has vouched for —
 * either a server-side verify call or a signature-checked webhook.
 *
 * Idempotent: the callback and the webhook usually both arrive, in either
 * order; only the first one changes anything. Marking the order paid and
 * deducting stock happen in the same transaction.
 */
export async function applyPaystackTransaction(transaction: PaystackTransaction): Promise<PaymentOutcome> {
  const result = await db.transaction(
    async (tx): Promise<{ outcome: PaymentOutcome; orderId?: string }> => {
      const [order] = await tx.select().from(orders).where(eq(orders.paymentReference, transaction.reference));
      if (!order) return { outcome: "not_found" };
      if (order.paymentStatus === "paid" || order.paymentStatus === "refunded") return { outcome: "already_paid" };

      if (transaction.status !== "success") {
        // Declined, or the customer came back without paying: free the pieces
        // straight away rather than waiting for the hold to lapse. Statuses
        // that may still complete (e.g. a pending mobile-money prompt) keep it.
        if (transaction.status === "failed" || transaction.status === "abandoned") {
          await releaseReservations(tx, order.id);
        }
        if (transaction.status === "failed") {
          if (order.paymentStatus !== "failed") {
            await tx.update(orders).set({ paymentStatus: "failed" }).where(eq(orders.id, order.id));
            await tx.insert(orderEvents).values({
              orderId: order.id,
              type: "payment_failed",
              note: transaction.gateway_response ?? "Payment was declined.",
            });
          }
        }
        return { outcome: "not_successful" };
      }

      if (transaction.amount !== order.total || transaction.currency !== order.currency) {
        await tx.update(orders).set({ needsAttention: true }).where(eq(orders.id, order.id));
        await tx.insert(orderEvents).values({
          orderId: order.id,
          type: "payment_mismatch",
          note: `Paystack reported ${transaction.currency} ${transaction.amount / 100}, expected ${order.currency} ${order.total / 100}. Not marked as paid.`,
        });
        return { outcome: "mismatch" };
      }

      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
      const stockTaken = await commitSale(tx, order.id, items);
      await tx
        .update(orders)
        .set({
          status: "paid",
          paymentStatus: "paid",
          paidAt: transaction.paid_at ? new Date(transaction.paid_at) : new Date(),
          paymentChannel: transaction.channel ?? null,
          paystackTransactionId: String(transaction.id),
          needsAttention: !stockTaken,
        })
        .where(eq(orders.id, order.id));
      await tx.insert(orderEvents).values({
        orderId: order.id,
        type: "paid",
        note: stockTaken
          ? `Payment confirmed by Paystack${transaction.channel ? ` (${transaction.channel.replace("_", " ")})` : ""}.`
          : "Payment confirmed, but the stock hold had expired and the pieces were sold to someone else. Contact the customer and refund.",
      });
      if (order.cartId) await tx.delete(cartItems).where(eq(cartItems.cartId, order.cartId));
      return { outcome: "paid", orderId: order.id };
    },
    { behavior: "immediate" },
  );

  if (result.outcome === "paid" && result.orderId) {
    const order = await getOrderById(result.orderId);
    if (order) await sendOrderConfirmation(order);
  }
  return result.outcome;
}

export async function getOrderById(id: string) {
  return db.query.orders.findFirst({ where: eq(orders.id, id), with: { items: true, events: { orderBy: desc(orderEvents.createdAt) } } });
}

export async function getOrderByNumber(number: string) {
  return db.query.orders.findFirst({ where: eq(orders.number, number), with: { items: true, events: { orderBy: desc(orderEvents.createdAt) } } });
}

export async function getOrdersForUser(userId: string) {
  return db.query.orders.findMany({
    where: and(eq(orders.userId, userId), sql`${orders.paymentStatus} != 'unpaid'`),
    with: { items: true },
    orderBy: desc(orders.createdAt),
  });
}

/** Which statuses an admin may move an order to from its current one. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["cancelled"],
  paid: ["processing", "shipped", "cancelled", "refunded"],
  processing: ["shipped", "cancelled", "refunded"],
  shipped: ["delivered", "refunded"],
  delivered: ["refunded"],
  cancelled: [],
  refunded: [],
};

export async function updateOrderStatus(
  orderId: string,
  next: OrderStatus,
  options: { trackingNumber?: string; restock?: boolean; note?: string } = {},
) {
  const updated = await db.transaction(
    async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, orderId));
      if (!order) throw new Error("Order not found.");
      if (!NEXT_STATUSES[order.status].includes(next)) {
        throw new Error(`An order that is “${STATUS_LABELS[order.status]}” cannot be moved to “${STATUS_LABELS[next]}”.`);
      }
      const wasPaid = order.paymentStatus === "paid";
      if (next === "cancelled" || next === "refunded") {
        await releaseReservations(tx, order.id);
        if (wasPaid && options.restock && !order.needsAttention) {
          const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
          await restockOrder(tx, order.id, items);
        }
      }
      await tx
        .update(orders)
        .set({
          status: next,
          paymentStatus: next === "refunded" ? "refunded" : order.paymentStatus,
          trackingNumber: options.trackingNumber?.trim() || order.trackingNumber,
          needsAttention: next === "cancelled" || next === "refunded" ? false : order.needsAttention,
        })
        .where(eq(orders.id, order.id));
      const extras = [
        options.trackingNumber?.trim() ? `Tracking: ${options.trackingNumber.trim()}.` : "",
        (next === "cancelled" || next === "refunded") && wasPaid && options.restock ? "Pieces returned to stock." : "",
        options.note?.trim() ?? "",
      ].filter(Boolean);
      await tx.insert(orderEvents).values({
        orderId: order.id,
        type: next,
        note: [`Marked as ${STATUS_LABELS[next].toLowerCase()}.`, ...extras].join(" "),
      });
      return order.id;
    },
    { behavior: "immediate" },
  );
  if (next === "shipped") {
    const order = await getOrderById(updated);
    if (order) await sendOrderShipped(order);
  }
}
