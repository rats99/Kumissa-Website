import { NextResponse, type NextRequest } from "next/server";
import { applyPaystackTransaction } from "@/lib/orders";
import { isValidWebhookSignature, type PaystackTransaction } from "@/lib/paystack";

/**
 * Paystack webhook. Add this URL in the Paystack dashboard:
 *   https://<your-domain>/api/webhooks/paystack
 *
 * Every request is authenticated by its HMAC-SHA512 signature (computed with
 * the secret key) before anything is read from it. This is what marks an
 * order paid when the customer never makes it back to the site.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  if (!isValidWebhookSignature(rawBody, request.headers.get("x-paystack-signature"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { event?: string; data?: PaystackTransaction };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (event.event === "charge.success" && event.data?.reference) {
    try {
      await applyPaystackTransaction(event.data);
    } catch (error) {
      console.error("[paystack] webhook processing failed:", error);
      // A non-2xx response makes Paystack retry later.
      return NextResponse.json({ error: "Processing failed" }, { status: 500 });
    }
  }
  return NextResponse.json({ received: true });
}
