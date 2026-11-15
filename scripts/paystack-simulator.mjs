#!/usr/bin/env node
/**
 * Paystack simulator — DEVELOPMENT ONLY.
 *
 * A tiny stand-in for the three parts of Paystack the shop talks to, so the
 * whole payment journey can be exercised without a Paystack account or
 * internet access:
 *
 *   POST /transaction/initialize        → returns a hosted "payment page" URL
 *   GET  /transaction/verify/:reference → reports what happened
 *   signed `charge.success` webhook     → POSTed to the shop, like the real one
 *
 * The shop only talks to this when PAYSTACK_API_URL points here AND the secret
 * key is a test key. There is no simulator code inside the application itself.
 *
 *   npm run paystack:sim
 */
import { createHmac, randomBytes } from "node:crypto";
import { createServer } from "node:http";

try {
  process.loadEnvFile(".env");
} catch {}

const PORT = Number(process.env.PAYSTACK_SIM_PORT ?? 4010);
const SECRET = process.env.PAYSTACK_SECRET_KEY ?? "";
const APP_URL = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const WEBHOOK_URL = process.env.PAYSTACK_SIM_WEBHOOK_URL ?? `${APP_URL}/api/webhooks/paystack`;

if (!SECRET.startsWith("sk_test_")) {
  console.error("The simulator needs PAYSTACK_SECRET_KEY to be a test key (sk_test_…). Any value works, e.g. sk_test_local.");
  process.exit(1);
}

/** reference → transaction */
const transactions = new Map();
let nextId = 4_000_000_001;

const json = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};
const readBody = async (req) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString();
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const publicView = (t) => ({
  id: t.id,
  status: t.status,
  reference: t.reference,
  amount: t.amount,
  currency: t.currency,
  channel: t.channel,
  paid_at: t.paid_at,
  gateway_response: t.gateway_response,
  customer: { email: t.email },
  metadata: t.metadata,
});

async function sendWebhook(t) {
  const body = JSON.stringify({ event: "charge.success", data: publicView(t) });
  const signature = createHmac("sha512", SECRET).update(body).digest("hex");
  try {
    const res = await fetch(WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "application/json", "x-paystack-signature": signature }, body });
    console.log(`  webhook → ${WEBHOOK_URL} (${res.status})`);
  } catch (error) {
    console.log(`  webhook → ${WEBHOOK_URL} FAILED: ${error.message}`);
  }
}

function paymentPage(t) {
  const amount = `GH₵${(t.amount / 100).toLocaleString("en-GH", { minimumFractionDigits: 2 })}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Paystack simulator</title>
<style>
  body{margin:0;font-family:system-ui,sans-serif;background:#0b2a3d;color:#10202b;min-height:100vh;display:grid;place-items:center}
  main{background:#fff;width:min(26rem,calc(100vw - 2rem));border-radius:10px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35)}
  .bar{background:#ffb703;color:#3d2c00;font-size:.75rem;font-weight:700;letter-spacing:.08em;text-align:center;padding:.6rem;text-transform:uppercase}
  .in{padding:1.75rem}
  h1{font-size:1rem;margin:0 0 .25rem;color:#567}
  .amt{font-size:2rem;font-weight:700;margin:0 0 .25rem}
  .ref{font-size:.8rem;color:#789;margin:0 0 1.5rem;word-break:break-all}
  button{display:block;width:100%;padding:.95rem;margin-top:.7rem;border-radius:6px;border:1px solid #cfd8dc;background:#fff;font-size:1rem;cursor:pointer}
  button.pay{background:#0ba4db;border-color:#0ba4db;color:#fff;font-weight:600}
  p.note{font-size:.8rem;color:#789;margin:1.25rem 0 0;line-height:1.5}
</style></head><body><main>
<div class="bar">Paystack simulator · development only · no real money</div>
<div class="in">
  <h1>${esc(t.email)}</h1>
  <p class="amt" data-testid="sim-amount">${amount}</p>
  <p class="ref">Reference ${esc(t.reference)}</p>
  <form method="post" action="/pay/${t.access_code}">
    <button class="pay" name="outcome" value="success" data-testid="sim-pay">Pay ${amount}</button>
    <button name="outcome" value="success_no_return">Pay, then close the tab (webhook only)</button>
    <button name="outcome" value="failed" data-testid="sim-decline">Card declined</button>
    <button name="outcome" value="abandoned" data-testid="sim-cancel">Cancel payment</button>
  </form>
  <p class="note">This page stands in for Paystack's hosted checkout so the shop can be tested end to end. With a real Paystack key the customer sees Paystack's own page here.</p>
</div></main></body></html>`;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const authorised = req.headers.authorization === `Bearer ${SECRET}`;

  if (req.method === "POST" && url.pathname === "/transaction/initialize") {
    if (!authorised) return json(res, 401, { status: false, message: "Invalid key" });
    const input = JSON.parse((await readBody(req)) || "{}");
    if (!input.email || !Number.isInteger(input.amount) || input.amount <= 0 || !input.reference) {
      return json(res, 400, { status: false, message: "email, amount and reference are required" });
    }
    if (transactions.has(input.reference)) return json(res, 400, { status: false, message: "Duplicate Transaction Reference" });
    const t = {
      id: nextId++,
      access_code: randomBytes(8).toString("hex"),
      reference: input.reference,
      email: input.email,
      amount: input.amount,
      currency: input.currency ?? "GHS",
      callback_url: input.callback_url,
      metadata: input.metadata ?? null,
      status: "abandoned",
      channel: null,
      paid_at: null,
      gateway_response: "The transaction was not completed",
    };
    transactions.set(t.reference, t);
    console.log(`initialize ${t.reference} — ${t.currency} ${(t.amount / 100).toFixed(2)} — ${t.email}`);
    return json(res, 200, {
      status: true,
      message: "Authorization URL created",
      data: { authorization_url: `http://localhost:${PORT}/pay/${t.access_code}`, access_code: t.access_code, reference: t.reference },
    });
  }

  const verify = url.pathname.match(/^\/transaction\/verify\/(.+)$/);
  if (req.method === "GET" && verify) {
    if (!authorised) return json(res, 401, { status: false, message: "Invalid key" });
    const t = transactions.get(decodeURIComponent(verify[1]));
    if (!t) return json(res, 400, { status: false, message: "Transaction reference not found" });
    return json(res, 200, { status: true, message: "Verification successful", data: publicView(t) });
  }

  const pay = url.pathname.match(/^\/pay\/([0-9a-f]+)$/);
  if (pay) {
    const t = [...transactions.values()].find((x) => x.access_code === pay[1]);
    if (!t) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Unknown transaction");
    }
    if (req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(paymentPage(t));
    }
    if (req.method === "POST") {
      const outcome = new URLSearchParams(await readBody(req)).get("outcome");
      console.log(`pay ${t.reference} → ${outcome}`);
      if (t.status !== "success") {
        if (outcome === "success" || outcome === "success_no_return") {
          Object.assign(t, { status: "success", channel: "card", paid_at: new Date().toISOString(), gateway_response: "Successful" });
          await sendWebhook(t);
        } else if (outcome === "failed") {
          Object.assign(t, { status: "failed", channel: "card", gateway_response: "Declined" });
        }
      }
      if (outcome === "success_no_return") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end("<p style='font-family:system-ui;padding:2rem'>Paid. The customer closed the tab — only the webhook reached the shop.</p>");
      }
      const back = new URL(t.callback_url);
      back.searchParams.set("trxref", t.reference);
      back.searchParams.set("reference", t.reference);
      res.writeHead(303, { Location: back.toString() });
      return res.end();
    }
  }

  json(res, 404, { status: false, message: "Not found" });
});

server.listen(PORT, () => {
  console.log(`Paystack simulator listening on http://localhost:${PORT}`);
  console.log(`Webhooks will be sent to ${WEBHOOK_URL}\n`);
});
