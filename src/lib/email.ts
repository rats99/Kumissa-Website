import "server-only";
import { countryName } from "./countries";
import { env } from "./env";
import { formatMoney } from "./money";

/**
 * Transactional email. With RESEND_API_KEY set, messages are sent through
 * Resend (https://resend.com). Without it — e.g. in local development — they
 * are printed to the server console instead, so nothing is silently lost.
 */
export async function sendEmail(message: { to: string; subject: string; html: string; text: string }) {
  if (!env.resendApiKey) {
    console.info(`\n[email:not-sent — RESEND_API_KEY not set]\nTo: ${message.to}\nSubject: ${message.subject}\n${message.text}\n`);
    return;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.emailFrom, to: message.to, subject: message.subject, html: message.html, text: message.text }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) console.error("[email] send failed:", response.status, await response.text());
  } catch (error) {
    // Email must never break checkout; log and move on.
    console.error("[email] send failed:", error);
  }
}

const esc = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f6f1ea;font-family:Helvetica,Arial,sans-serif;color:#1c1a22">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffdf9;padding:40px 36px">
<tr><td style="font-family:Georgia,serif;font-size:22px;letter-spacing:6px;text-align:center;padding-bottom:28px;border-bottom:1px solid #e4d9cb">KUMISSA</td></tr>
<tr><td style="padding-top:28px"><h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 16px">${esc(title)}</h1>${body}</td></tr>
<tr><td style="padding-top:32px;font-size:12px;color:#7a7168;border-top:1px solid #e4d9cb">Kumissa · Accra, Ghana · Made in limited runs from deadstock fabric.</td></tr>
</table></td></tr></table></body></html>`;
}

export type EmailOrder = {
  number: string;
  accessToken: string;
  email: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postalCode: string | null;
  country: string;
  shippingName: string;
  shippingAmount: number;
  subtotal: number;
  total: number;
  trackingNumber?: string | null;
  items: { productName: string; size: string; colour: string; quantity: number; unitPrice: number }[];
};

function orderSummary(order: EmailOrder) {
  const rows = order.items
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #eee5d9">${esc(i.productName)}<br><span style="color:#7a7168;font-size:13px">${esc(i.colour)} · ${esc(i.size)} · Qty ${i.quantity}</span></td><td align="right" style="padding:8px 0;border-bottom:1px solid #eee5d9">${formatMoney(i.unitPrice * i.quantity)}</td></tr>`,
    )
    .join("");
  const address = [order.line1, order.line2, order.city, order.region, order.postalCode, countryName(order.country)]
    .filter(Boolean)
    .map((part) => esc(part!))
    .join(", ");
  const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:1.5">${rows}
<tr><td style="padding-top:12px">Subtotal</td><td align="right" style="padding-top:12px">${formatMoney(order.subtotal)}</td></tr>
<tr><td>${esc(order.shippingName)}</td><td align="right">${order.shippingAmount ? formatMoney(order.shippingAmount) : "Free"}</td></tr>
<tr><td style="padding-top:8px;font-weight:bold">Total</td><td align="right" style="padding-top:8px;font-weight:bold">${formatMoney(order.total)}</td></tr></table>
<p style="font-size:14px;line-height:1.6;color:#4a443d;margin:20px 0 0"><strong>Delivery</strong><br>${esc(order.fullName)} · ${esc(order.phone)}<br>${address || "Studio pickup, Accra"}</p>`;
  const text = [
    ...order.items.map((i) => `${i.productName} (${i.colour}, ${i.size}) × ${i.quantity} — ${formatMoney(i.unitPrice * i.quantity)}`),
    `Subtotal: ${formatMoney(order.subtotal)}`,
    `${order.shippingName}: ${order.shippingAmount ? formatMoney(order.shippingAmount) : "Free"}`,
    `Total: ${formatMoney(order.total)}`,
  ].join("\n");
  return { html, text };
}

const orderUrl = (order: EmailOrder) => `${env.appUrl}/order/${order.number}?token=${order.accessToken}`;

export async function sendOrderConfirmation(order: EmailOrder) {
  const summary = orderSummary(order);
  const url = orderUrl(order);
  await sendEmail({
    to: order.email,
    subject: `Your Kumissa order ${order.number}`,
    html: layout(
      "Thank you for your order",
      `<p style="font-size:15px;line-height:1.6;margin:0 0 20px">Dear ${esc(order.fullName.split(" ")[0])}, we have received your payment and your order <strong>${order.number}</strong> is confirmed. We will write again when it is on its way.</p>${summary.html}<p style="margin:28px 0 0"><a href="${url}" style="display:inline-block;background:#1b2a4e;color:#fff;text-decoration:none;padding:14px 26px;font-size:13px;letter-spacing:2px;text-transform:uppercase">View your order</a></p>`,
    ),
    text: `Thank you for your order ${order.number}.\n\n${summary.text}\n\nView your order: ${url}`,
  });
  if (env.notifyEmail) {
    await sendEmail({
      to: env.notifyEmail,
      subject: `New order ${order.number} — ${formatMoney(order.total)}`,
      html: layout(`New order ${order.number}`, `${summary.html}<p><a href="${env.appUrl}/admin/orders">Open in admin</a></p>`),
      text: `New order ${order.number} from ${order.fullName} <${order.email}>\n\n${summary.text}`,
    });
  }
}

export async function sendOrderShipped(order: EmailOrder) {
  const url = orderUrl(order);
  const tracking = order.trackingNumber ? `Tracking number: ${order.trackingNumber}` : "";
  await sendEmail({
    to: order.email,
    subject: `Your Kumissa order ${order.number} is on its way`,
    html: layout(
      "Your order is on its way",
      `<p style="font-size:15px;line-height:1.6">Your order <strong>${order.number}</strong> has left our studio via ${esc(order.shippingName)}.${tracking ? `<br><strong>${esc(tracking)}</strong>` : ""}</p><p><a href="${url}">View your order</a></p>`,
    ),
    text: `Your order ${order.number} has shipped via ${order.shippingName}. ${tracking}\n${url}`,
  });
}

export async function sendDesignRequestNotification(request: { productName: string; name: string; email: string; message: string | null }) {
  if (!env.notifyEmail) {
    console.info(`[design-request] ${request.name} <${request.email}> asked about “${request.productName}” (saved in Admin → Requests).`);
    return;
  }
  await sendEmail({
    to: env.notifyEmail,
    subject: `Design request: ${request.productName}`,
    html: layout(
      "New design request",
      `<p style="font-size:15px;line-height:1.6"><strong>${esc(request.name)}</strong> (${esc(request.email)}) would like <strong>${esc(request.productName)}</strong> in another fabric.</p>${request.message ? `<p style="font-size:15px;line-height:1.6;white-space:pre-wrap">${esc(request.message)}</p>` : ""}`,
    ),
    text: `${request.name} <${request.email}> requested ${request.productName} in another fabric.\n\n${request.message ?? ""}`,
  });
}

export async function sendPasswordReset(to: string, token: string) {
  const url = `${env.appUrl}/account/reset/${token}`;
  await sendEmail({
    to,
    subject: "Reset your Kumissa password",
    html: layout(
      "Reset your password",
      `<p style="font-size:15px;line-height:1.6">Use the link below to choose a new password. It expires in one hour. If you did not ask for this, you can ignore this email.</p><p><a href="${url}">${url}</a></p>`,
    ),
    text: `Reset your Kumissa password (link expires in one hour): ${url}`,
  });
}
