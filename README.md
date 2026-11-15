# Kumissa — e-commerce website

The online store for **Kumissa**, a Ghanaian womenswear label that makes limited editions from deadstock fabric.

A complete storefront (home, shop, product pages, search, cart, wishlist, checkout, accounts), a real Paystack payment
integration, a proper inventory system, and an admin area for products, orders, customers, shipping rates and imagery.

## Quick start

Requires Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env
npm run setup
npm run dev
```

`npm run setup` creates the database, the shipping methods, an admin account and 29 placeholder products.
The site is then at <http://localhost:3000> and the admin at <http://localhost:3000/admin>.

Development admin login: `admin@kumissa.com` / `kumissa-admin` (set `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`
before running setup to choose your own — always do this for a real deployment).

### Taking a test payment without a Paystack account

The checkout talks to Paystack for real. To try the whole journey locally before you have keys, run the bundled
Paystack simulator in a second terminal and point the app at it:

```bash
npm run paystack:sim
```

and in `.env`:

```
PAYSTACK_SECRET_KEY=sk_test_local
PAYSTACK_API_URL=http://localhost:4010
```

The simulator is a separate script (`scripts/paystack-simulator.mjs`), not part of the application. The app ignores
`PAYSTACK_API_URL` unless the key is a test key, so it can never be used with live credentials.

## Where credentials go

Everything sensitive is an environment variable, documented in [`.env.example`](.env.example). Nothing is hard-coded and
no secret is ever sent to the browser.

| Variable | What it is | Where to get it |
| --- | --- | --- |
| `APP_URL` | Public address of the site, e.g. `https://kumissa.com` | Your domain |
| `PAYSTACK_SECRET_KEY` | Paystack **secret** key. `sk_test_…` for development/staging, `sk_live_…` for production only | Paystack dashboard → Settings → API Keys & Webhooks |
| `DATABASE_URL`, `DATABASE_AUTH_TOKEN` | Database. A local file by default; a Turso/libSQL URL + token in production | turso.tech (or keep a file on a persistent disk) |
| `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFY_EMAIL` | Order confirmation / shipping emails, and where Kumissa is notified | resend.com |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first admin account, created by `npm run db:seed` | You choose |

### Connecting a real Paystack account

1. Put the **test** secret key in `.env` as `PAYSTACK_SECRET_KEY` and remove `PAYSTACK_API_URL`.
2. In the Paystack dashboard set the **Webhook URL** to `https://<your-domain>/api/webhooks/paystack`.
3. Place a test order with a [Paystack test card](https://paystack.com/docs/payments/test-payments/).
4. When ready to launch, set the **live** key in your production host's secret settings — never in a file in the repository.

Keep test and live keys in separate environments. The admin sidebar always shows which mode is active
(“Paystack: test mode” / “live” / “not configured”). The public key is not needed: customers pay on Paystack's own
hosted page, so no card data touches this site.

## How it works

**Stack:** Next.js 16 (App Router, React 19, TypeScript) · Drizzle ORM on SQLite/libSQL · Tailwind CSS 4 · Paystack.
Pages are server-rendered; all commerce data lives in the database.

```
src/
  app/(store)/      storefront pages          app/admin/        admin area
  app/actions/      server actions (forms)    app/api/webhooks/ Paystack webhook
  components/       UI                        db/schema.ts      data model
  lib/              inventory, orders, paystack, cart, auth, shipping, email, storage
scripts/            migrate, seed, Paystack simulator
tests/e2e.cjs       end-to-end test of the whole journey
```

### Inventory

Stock is counted **per size**. In the admin you type how many pieces you have in each size; the product's total is the
sum (2 × M + 2 × L shows as “Available: 4 pieces”). It only ever changes in `src/lib/inventory.ts`:

- **Entering stock** — Admin → Products shows a small box per size for every product: type the numbers and press Save.
  The same table (with add/remove size and XS–XL / UK 6–16 / One size presets) is on each product's edit page.
- Adding to the cart and starting checkout both check that size's availability on the server.
- When a customer continues to payment, their pieces are **held** for 30 minutes (`RESERVATION_MINUTES`) so nobody else
  can buy them mid-payment. Holds are released immediately if the payment fails or is cancelled.
- When Paystack confirms the payment, that size's quantity is reduced **in the same database transaction** that marks
  the order paid. A size at zero is crossed out; when every size is at zero the product shows *Out of stock* and offers
  *Request this design*.
- The database itself refuses a negative quantity, and every change is logged per size (visible as “Stock history” on
  the product's admin page).

### Payment flow

1. Checkout form is validated on the server; prices and shipping are recalculated from the database.
2. A pending order is created and stock is held.
3. The server initialises a Paystack transaction and redirects the customer to Paystack.
4. On return, the server **verifies the transaction with Paystack** using the secret key, and checks the amount and currency.
5. Paystack's signed **webhook** does the same independently, so an order is confirmed even if the customer closes the tab.
6. Only then is the order marked paid, stock reduced, the cart emptied and the confirmation email sent. Steps 4 and 5 are
   idempotent — whichever arrives first wins.

Refunds: marking an order *Refunded* in the admin records it and (optionally) returns the pieces to stock; the money
itself is refunded from the Paystack dashboard.

### Replacing the placeholders

- **Products** — Admin → Products. Edit or delete the 29 demo pieces, or start clean with `npm run db:reset` followed by
  `npm run db:migrate && npm run db:seed -- --no-demo`.
- **Product photographs** — upload on each product (portrait, ideally 4:5). Until a product has a photo it shows an
  illustrated plate. Tick “Show the illustration as well as photographs” to keep the drawing in the gallery after the photos.
  Three of Kumissa's reference photographs are seeded from `scripts/seed-assets/`.
- **Campaign imagery** (home hero, About page) — Admin → Imagery.
- **Shipping rates** — Admin → Shipping. The storefront's shipping page and checkout read the same table.
- **Contact details** — `src/lib/site.ts`. **Policies** (returns, privacy, terms) are sensible drafts in
  `src/app/(store)/…/page.tsx` and should be reviewed before launch.

## Deploying

The app is a standard Node server (`npm run build && npm start`). Two things must persist between deploys:

- the **database** — either keep `data/` on a persistent disk, or set `DATABASE_URL` to a hosted libSQL/Turso database;
- **uploaded images** in `UPLOAD_DIR` — a persistent disk. (For a host without one, swap the three functions in
  `src/lib/storage.ts` for S3/R2.)

Hosts with a persistent volume (Railway, Render, Fly.io, a VPS) work as-is. On deploy run `npm run db:migrate`, and
`npm run db:seed -- --no-demo` once to create the admin account and shipping methods. Serve over HTTPS and set `APP_URL`.

## Testing

```bash
npm run typecheck
npm run test:e2e
```

`tests/e2e.cjs` drives a real browser through the full journey on desktop and mobile — browse, select size, cart,
checkout, Paystack (simulator), server-side verification, confirmation, inventory reduction; selling out and requesting a
design; two customers competing for the last pieces; declined and abandoned payments; webhook-only confirmation;
accounts; the admin; security checks; a crawl of every internal link; and responsive overflow checks. It needs the app
and the simulator running on a freshly reset database, and Playwright installed
(`npm i -D playwright && npx playwright install chromium`). Stop the app before `npm run db:reset`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop / build / run in production |
| `npm run setup` | Migrate + seed (first run) |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` · `db:seed` · `db:reset` | Apply migrations · seed · delete the local database |
| `npm run paystack:sim` | Local Paystack simulator |
| `npm run test:e2e` | End-to-end tests |
