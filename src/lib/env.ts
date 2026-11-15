import "server-only";

/**
 * Central place for server-side configuration. Everything sensitive comes from
 * environment variables (see .env.example) and is never sent to the browser.
 */
export const env = {
  appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  isProduction: process.env.NODE_ENV === "production",

  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY ?? "",
  /** Only honoured with test keys — see src/lib/paystack.ts. */
  paystackApiUrl: process.env.PAYSTACK_API_URL ?? "",

  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "Kumissa <orders@kumissa.com>",
  /** Where new-order and design-request notifications are sent. */
  notifyEmail: process.env.NOTIFY_EMAIL ?? "",

  uploadDir: process.env.UPLOAD_DIR ?? "./data/uploads",
  /** How long stock is held for a customer who is on the payment page. */
  reservationMinutes: Number(process.env.RESERVATION_MINUTES ?? 30),
};
