import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { env } from "@/lib/env";
import { applyPaystackTransaction } from "@/lib/orders";
import { verifyTransaction } from "@/lib/paystack";

/**
 * Paystack sends the customer back here after payment. The query string is
 * NOT trusted: we ask Paystack's API (with the secret key) what really
 * happened to this reference, and only then update the order.
 */
export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference") ?? request.nextUrl.searchParams.get("trxref") ?? "";
  const to = (path: string) => NextResponse.redirect(new URL(path, env.appUrl), 303);

  const [order] = reference
    ? await db.select({ number: orders.number, accessToken: orders.accessToken }).from(orders).where(eq(orders.paymentReference, reference))
    : [];
  if (!order) return to("/cart");
  const orderPage = `/order/${order.number}?token=${order.accessToken}`;

  try {
    const transaction = await verifyTransaction(reference);
    const outcome = await applyPaystackTransaction(transaction);
    if (outcome === "paid" || outcome === "already_paid") return to(orderPage);
    if (outcome === "mismatch") return to(orderPage);
    return to(`/checkout?payment=${transaction.status === "failed" ? "failed" : "cancelled"}`);
  } catch (error) {
    // Could not reach Paystack right now. The webhook will still confirm the
    // payment; the order page shows a "confirming" state until it does.
    console.error("[paystack] verify failed:", error);
    return to(orderPage);
  }
}
