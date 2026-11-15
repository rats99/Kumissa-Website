"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { addresses, orderEvents, orders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { getCountry } from "@/lib/countries";
import { env } from "@/lib/env";
import { getOwner } from "@/lib/guest";
import { InsufficientStockError, releaseReservations } from "@/lib/inventory";
import { CheckoutError, createPendingOrder } from "@/lib/orders";
import { initializeTransaction, PaystackError } from "@/lib/paystack";
import { rateLimitVisitor } from "@/lib/rate-limit";
import { resolveShippingMethod } from "@/lib/shipping";

export type CheckoutState =
  | { ok: true; redirectUrl: string }
  | { ok: false; message: string; errors?: Record<string, string> }
  | null;

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  fullName: z.string().trim().min(2, "Enter your full name.").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number, including country code if outside Ghana."),
  country: z.string().refine((code) => !!getCountry(code), "Select a country."),
  line1: optional(160),
  line2: optional(160),
  city: optional(100),
  region: optional(100),
  postalCode: optional(20),
  note: optional(500),
  shipping: z.string().min(1, "Choose a delivery method.").max(60),
  saveAddress: z.string().optional(),
});

/**
 * Checkout, server side:
 *   1. validate the form            4. hold the stock for this customer
 *   2. re-price the cart from the DB 5. initialise the Paystack transaction
 *   3. create the pending order      6. hand back Paystack's hosted payment URL
 * Nothing is marked as paid here — that only happens after Paystack confirms.
 */
export async function startCheckoutAction(_: CheckoutState, formData: FormData): Promise<CheckoutState> {
  if (!(await rateLimitVisitor("checkout", 12, 600))) {
    return { ok: false, message: "Too many checkout attempts. Please wait a few minutes and try again." };
  }
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { ok: false, message: "Please check the highlighted fields.", errors };
  }
  const data = parsed.data;

  const method = await resolveShippingMethod(data.shipping, data.country);
  if (!method) return { ok: false, message: "Please choose a delivery method.", errors: { shipping: "That delivery method is not available for your country." } };

  const isPickup = method.zone === "pickup";
  if (!isPickup) {
    const errors: Record<string, string> = {};
    if (!data.line1) errors.line1 = "Enter your delivery address.";
    if (!data.city) errors.city = "Enter your town or city.";
    if (Object.keys(errors).length) return { ok: false, message: "Please check the highlighted fields.", errors };
  }

  const [owner, user] = await Promise.all([getOwner(), getCurrentUser()]);
  const cart = await getCart(owner);
  if (!cart.id || cart.lines.length === 0) return { ok: false, message: "Your bag is empty." };

  let order: Awaited<ReturnType<typeof createPendingOrder>>;
  try {
    order = await createPendingOrder(
      cart.id,
      {
        userId: user?.id ?? null,
        email: data.email,
        fullName: data.fullName,
        phone: data.phone,
        line1: isPickup ? "" : data.line1!,
        line2: isPickup ? null : data.line2,
        city: isPickup ? "" : data.city!,
        region: isPickup ? null : data.region,
        postalCode: isPickup ? null : data.postalCode,
        country: data.country,
        note: data.note,
      },
      method,
    );
  } catch (error) {
    if (error instanceof InsufficientStockError || error instanceof CheckoutError) {
      return { ok: false, message: `${error.message} Please review your bag.` };
    }
    throw error;
  }

  if (user && data.saveAddress && !isPickup) {
    const existing = await db.select({ id: addresses.id, line1: addresses.line1 }).from(addresses).where(eq(addresses.userId, user.id));
    if (!existing.some((a) => a.line1 === data.line1)) {
      await db.insert(addresses).values({
        userId: user.id,
        fullName: data.fullName,
        phone: data.phone,
        line1: data.line1!,
        line2: data.line2,
        city: data.city!,
        region: data.region,
        postalCode: data.postalCode,
        country: data.country,
        isDefault: existing.length === 0,
      });
    }
  }

  try {
    const transaction = await initializeTransaction({
      email: order.email,
      amount: order.total,
      reference: order.paymentReference,
      callbackUrl: `${env.appUrl}/checkout/callback`,
      metadata: { order_number: order.number, custom_fields: [{ display_name: "Order", variable_name: "order_number", value: order.number }] },
    });
    return { ok: true, redirectUrl: transaction.authorization_url };
  } catch (error) {
    // Payment could not be started: give the pieces back straight away.
    await releaseReservations(db, order.id);
    await db.update(orders).set({ status: "cancelled" }).where(eq(orders.id, order.id));
    await db.insert(orderEvents).values({ orderId: order.id, type: "cancelled", note: "Payment could not be started." });
    if (error instanceof PaystackError) {
      console.error("[paystack] initialise failed:", error.message);
      return {
        ok: false,
        message:
          error.code === "not_configured"
            ? "Online payment is not set up yet. Please contact us to complete your order."
            : "We could not reach our payment partner. You have not been charged — please try again.",
      };
    }
    throw error;
  }
}
