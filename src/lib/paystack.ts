import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/**
 * Paystack integration (https://paystack.com/docs/api/).
 *
 * Flow: the server initialises a transaction and redirects the customer to
 * Paystack's hosted checkout. Card and mobile-money details are entered on
 * Paystack — they never touch this application. Afterwards the server
 * verifies the transaction with the secret key (callback) and also accepts
 * Paystack's signed webhook, so an order is paid even if the customer closes
 * the tab before returning.
 *
 * The secret key is read from PAYSTACK_SECRET_KEY and only used here, on the
 * server. `sk_test_…` keys run in Paystack test mode, `sk_live_…` in live mode.
 */

const LIVE_API = "https://api.paystack.co";

export class PaystackError extends Error {
  constructor(message: string, public code: "not_configured" | "request_failed" = "request_failed") {
    super(message);
    this.name = "PaystackError";
  }
}

export type PaystackMode = "live" | "test" | "unconfigured";

export function paystackMode(): PaystackMode {
  const key = env.paystackSecretKey;
  if (key.startsWith("sk_live_")) return "live";
  if (key.startsWith("sk_test_")) return "test";
  return "unconfigured";
}

function config() {
  const mode = paystackMode();
  if (mode === "unconfigured") {
    throw new PaystackError("Paystack is not configured. Set PAYSTACK_SECRET_KEY.", "not_configured");
  }
  // A custom API URL (the local simulator) is only ever honoured with a test
  // key. Live keys always talk to the real Paystack API.
  const baseUrl = mode === "test" && env.paystackApiUrl ? env.paystackApiUrl.replace(/\/$/, "") : LIVE_API;
  return { secretKey: env.paystackSecretKey, baseUrl, mode };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const { secretKey, baseUrl } = config();
  let response: Response;
  try {
    response = await fetch(baseUrl + path, {
      ...init,
      headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json", ...init?.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new PaystackError("Could not reach Paystack. Please try again.");
  }
  const body = (await response.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!response.ok || !body?.status || !body.data) {
    throw new PaystackError(body?.message ?? `Paystack responded with ${response.status}.`);
  }
  return body.data;
}

export async function initializeTransaction(input: {
  email: string;
  /** Amount in pesewas. */
  amount: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}) {
  return request<{ authorization_url: string; access_code: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: input.amount,
      currency: "GHS",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    }),
  });
}

export type PaystackTransaction = {
  id: number | string;
  status: string; // "success" | "failed" | "abandoned" | "ongoing" | "pending" | …
  reference: string;
  amount: number;
  currency: string;
  channel?: string | null;
  paid_at?: string | null;
  gateway_response?: string | null;
};

export async function verifyTransaction(reference: string) {
  return request<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

/** Paystack signs webhooks with HMAC-SHA512 of the raw body using the secret key. */
export function isValidWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!signature || paystackMode() === "unconfigured") return false;
  const expected = createHmac("sha512", env.paystackSecretKey).update(rawBody).digest();
  const received = Buffer.from(signature, "hex");
  return expected.length === received.length && timingSafeEqual(expected, received);
}
