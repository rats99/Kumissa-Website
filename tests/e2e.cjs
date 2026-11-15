/**
 * End-to-end test of the Kumissa storefront.
 *
 * Drives a real browser through the whole customer journey and the admin,
 * against a running app and the Paystack simulator:
 *
 *   npm run db:reset           # fresh demo database — do this while the app is stopped
 *   npm run paystack:sim       # terminal 1
 *   npm run dev                # terminal 2  (or: npm run build && npm start)
 *   npm run test:e2e           # terminal 3
 *
 * Needs Playwright (`npm i -D playwright && npx playwright install chromium`).
 * Screenshots are written to tests/screenshots/.
 */
const { chromium, devices } = require("playwright");
const { createHmac } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "admin@kumissa.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "kumissa-admin";
const SHOTS = path.join(__dirname, "screenshots");
fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0;
const failures = [];
const consoleErrors = [];

function check(condition, label, detail = "") {
  if (condition) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failures.push(label);
    console.log(`  ✗ ${label} ${detail}`);
  }
}

async function section(title, fn) {
  console.log(`\n${title}`);
  try {
    await fn();
  } catch (error) {
    failures.push(`${title}: ${error.message.split("\n")[0]}`);
    console.log(`  ✗ ${title} threw: ${error.message.split("\n").slice(0, 4).join("\n    ")}`);
  }
}

function watch(page) {
  page.on("pageerror", (e) => consoleErrors.push(`${page.url()} — ${e.message}`));
  page.on("console", (m) => {
    // Headless Chromium adds a caret-color style that React reports as a hydration diff; it is not an app error.
    if (m.type() === "error" && !m.text().includes("caret-color") && !m.text().includes("404 (Not Found)")) consoleErrors.push(`${page.url()} — ${m.text().slice(0, 200)}`);
  });
  return page;
}

/** Waits briefly for something to appear; resolves to true/false rather than throwing. */
const seen = (locator) => locator.first().waitFor({ state: "visible", timeout: 10000 }).then(() => true, () => false);

const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });

/** Reads "Available: N pieces" / "Out of stock" from a product page. */
async function availableOn(page, slug) {
  await page.goto(`${BASE}/products/${slug}`, { waitUntil: "networkidle" });
  const text = await page.locator("p.eyebrow", { hasText: /Available:|Out of stock/i }).first().innerText();
  const match = text.match(/Available: (\d+)/i);
  return match ? Number(match[1]) : 0;
}

async function addToBag(page, slug, size = "M", quantity = 1) {
  await page.goto(`${BASE}/products/${slug}`, { waitUntil: "networkidle" });
  await page.locator("fieldset label", { hasText: new RegExp(`^${size}$`) }).click();
  for (let i = 1; i < quantity; i++) await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Add to bag" }).click();
}

async function fillCheckout(page, { email, name = "Ama Mensah", country = "GH", method } = {}) {
  await page.goto(`${BASE}/checkout`, { waitUntil: "networkidle" });
  if (email) await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Full name", { exact: true }).fill(name);
  await page.getByLabel("Phone", { exact: true }).fill("+233 24 123 4567");
  await page.locator("#f-country").selectOption(country);
  if (method) await page.getByText(method, { exact: true }).click();
  if (await page.getByLabel("Address", { exact: true }).isVisible()) {
    await page.getByLabel("Address", { exact: true }).fill("12 Osu Badu Street");
    await page.getByLabel("Town / city", { exact: true }).fill(country === "GH" ? "Accra" : "London");
    if (country !== "GH") await page.locator("#f-postalCode").fill("E1 6AN");
  }
}

async function goToPayment(page) {
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.waitForURL("**/pay/**", { timeout: 20000 });
}

async function adminLogin(page) {
  await page.goto(`${BASE}/account/login?next=/admin`, { waitUntil: "networkidle" });
  await page.getByLabel("Email", { exact: true }).fill(ADMIN_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => url.pathname === "/admin");
}

(async () => {
  const browser = await chromium.launch();
  const desktop = { viewport: { width: 1440, height: 900 } };
  const mobile = { ...devices["iPhone 13"] };
  const stamp = Date.now().toString(36);

  /* ─────────────────────────────────────────────────────────────── */
  await section("1. Guest purchase, international (desktop): browse → pay → confirmation → stock −1", async () => {
    const page = watch(await (await browser.newContext(desktop)).newPage());
    const slug = "elmina-corset-top";
    const before = await availableOn(page, slug);
    check(before > 0, `product starts in stock (${before})`);

    await page.goto(`${BASE}/shop`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: /Elmina Corset Top/ }).first().click();
    await page.waitForURL(`**/products/${slug}`);

    await page.getByRole("button", { name: "Add to bag" }).click();
    check(await seen(page.getByText("Please select a size.")), "size is required before adding to bag");

    await page.locator("fieldset label", { hasText: /^S$/ }).click();
    await page.getByRole("button", { name: "Add to bag" }).click();
    await page.getByRole("heading", { name: "Added to your bag" }).waitFor();
    await shot(page, "01-added-to-bag");
    await page.getByRole("link", { name: /View bag/ }).click();
    await page.waitForURL("**/cart");
    check(await seen(page.getByRole("heading", { name: "Elmina Corset Top" })), "cart lists the product");
    check((await page.locator("aside").innerText()).includes("GH₵1,150"), "cart shows subtotal");
    await shot(page, "02-cart");

    await fillCheckout(page, { email: `guest-${stamp}@example.com`, country: "GB" });
    check(await seen(page.getByText("DHL Express — UK & Europe")), "international destination offers DHL Express");
    check((await page.getByTestId("checkout-total").innerText()) === "GH₵2,100", "total = subtotal + DHL shipping");
    await shot(page, "03-checkout");
    await goToPayment(page);
    check((await page.getByTestId("sim-amount").innerText()).includes("2,100.00"), "Paystack is asked for the server-calculated total");
    check((await availableOn(await watch(await (await browser.newContext(desktop)).newPage()), slug)) === before - 1, "piece is held for the customer while they pay");
    await page.getByTestId("sim-pay").click();
    await page.waitForURL("**/order/**");
    check((await page.getByTestId("order-status").innerText()) === "Paid", "order is marked Paid after server-side verification");
    check(await seen(page.getByRole("heading", { name: /Thank you/ })), "confirmation page is shown");
    await shot(page, "04-confirmation");
    const orderUrl = page.url();
    check((await availableOn(page, slug)) === before - 1, `inventory reduced by one (${before} → ${before - 1})`);
    await page.goto(`${BASE}/cart`, { waitUntil: "networkidle" });
    check(await seen(page.getByText("Your bag is empty.")), "cart is emptied after payment");

    const stranger = await (await browser.newContext(desktop)).newPage();
    const res = await stranger.goto(orderUrl.split("?")[0]);
    check(res.status() === 404, "order page is not viewable without its private token");
  });

  /* ─────────────────────────────────────────────────────────────── */
  await section("2. Last piece (mobile): stock reaches zero → Out of Stock → Request This Design", async () => {
    const page = watch(await (await browser.newContext(mobile)).newPage());
    const slug = "odumase-kimono-jacket";
    check((await availableOn(page, slug)) === 1, "one piece left");
    await shot(page, "05-mobile-product");
    check(await page.getByRole("button", { name: "Increase quantity" }).isDisabled(), "cannot select more than the one remaining");
    await addToBag(page, slug, "M");
    await page.getByRole("heading", { name: "Added to your bag" }).waitFor();
    await page.getByRole("link", { name: "Checkout", exact: true }).click();
    await page.waitForURL("**/checkout");
    await fillCheckout(page, { email: `mobile-${stamp}@example.com`, method: "Nationwide delivery" });
    check((await page.getByTestId("checkout-total").innerText()) === "GH₵1,920", "Ghana delivery rate applied");
    await shot(page, "06-mobile-checkout");
    await goToPayment(page);
    await page.getByTestId("sim-pay").click();
    await page.waitForURL("**/order/**");
    await shot(page, "07-mobile-confirmation");

    check((await availableOn(page, slug)) === 0, "inventory is now zero");
    check(await page.getByRole("button", { name: "Out of stock" }).isDisabled(), "product shows a disabled Out of Stock button");
    check((await page.getByRole("button", { name: "Add to bag" }).count()) === 0, "Add to Bag is gone");
    check(await seen(page.getByRole("heading", { name: "Love the design?" })), "“Love the design?” panel is shown");

    await page.getByRole("button", { name: "Request this design" }).click();
    await page.locator("dialog[open] #f-name").fill("Esi Boateng");
    await page.locator("dialog[open] #f-email").fill(`esi-${stamp}@example.com`);
    await page.locator("dialog[open] #f-message").fill("I would love this in a navy linen, size M.");
    await shot(page, "08-mobile-request-design");
    await page.getByRole("button", { name: "Send request" }).click();
    await page.getByText(/We have your request/).waitFor();
    check(true, "design request is accepted");

    await page.goto(`${BASE}/shop/outerwear`, { waitUntil: "networkidle" });
    const card = page.locator("article", { hasText: "Odumase Kimono Jacket" });
    check((await card.innerText()).toLowerCase().includes("sold out"), "shop card is marked Sold out");
    await shot(page, "09-mobile-shop-sold-out");
  });

  /* ─────────────────────────────────────────────────────────────── */
  await section("3. Per-size stock and overselling: two customers, one M and one S", async () => {
    const slug = "aburi-column-dress";
    const a = watch(await (await browser.newContext(desktop)).newPage());
    const b = watch(await (await browser.newContext(desktop)).newPage());
    check((await availableOn(a, slug)) === 2, "total shows 2 (1 × S + 1 × M)");
    check(await a.locator('input[name="size"][value="L"]').isDisabled(), "a size with no pieces (L) cannot be selected");
    check(!(await a.locator('input[name="size"][value="M"]').isDisabled()), "a size with pieces (M) can be selected");
    await addToBag(a, slug, "M", 1);
    await a.getByRole("heading", { name: "Added to your bag" }).waitFor();
    await addToBag(b, slug, "M", 1);
    await b.getByRole("heading", { name: "Added to your bag" }).waitFor();

    await addToBag(a, slug, "M", 1);
    await a.locator("p[role=alert]").waitFor();
    check(/already have the last/.test(await a.locator("p[role=alert]").innerText()), "cannot add more of a size than exist");

    await fillCheckout(a, { email: `first-${stamp}@example.com` });
    await goToPayment(a); // customer A is now on the payment page holding the only M

    check((await availableOn(b, slug)) === 1, "while A pays, the total drops to 1 (the S)");
    check(await b.locator('input[name="size"][value="M"]').isDisabled(), "…and M shows as sold out to everyone else");
    await b.goto(`${BASE}/cart`, { waitUntil: "networkidle" });
    check(await seen(b.getByText(/Size M sold out — please remove/)), "customer B's cart flags the size");
    check(await b.getByRole("button", { name: "Update your bag to continue" }).isDisabled(), "customer B cannot proceed to checkout");

    await a.getByTestId("sim-cancel").click(); // A abandons payment
    await a.waitForURL("**/checkout?payment=cancelled");
    check(await seen(a.getByText(/no money has been taken/)), "cancelled payment is explained, bag kept");
    check((await availableOn(b, slug)) === 2, "the M is released as soon as A returns without paying");

    await fillCheckout(b, { email: `second-${stamp}@example.com` });
    await goToPayment(b);
    await b.getByTestId("sim-pay").click();
    await b.waitForURL("**/order/**");
    check((await availableOn(b, slug)) === 1, "B's purchase leaves a total of 1");
    check(await b.locator('input[name="size"][value="M"]').isDisabled(), "M is now sold out");
    check(!(await b.locator('input[name="size"][value="S"]').isDisabled()), "S is still for sale");

    await a.goto(`${BASE}/checkout`, { waitUntil: "networkidle" });
    check(a.url().endsWith("/cart"), "A (still wanting the M) is sent back to the cart, not to payment");
    check(await seen(a.getByText(/Size M sold out — please remove/)), "A is told the M has gone");
  });

  /* ─────────────────────────────────────────────────────────────── */
  await section("4. Declined payment: no order, no stock change", async () => {
    const page = watch(await (await browser.newContext(desktop)).newPage());
    const slug = "keta-shirt-dress";
    const before = await availableOn(page, slug);
    await addToBag(page, slug, "L");
    await page.getByRole("heading", { name: "Added to your bag" }).waitFor();
    await fillCheckout(page, { email: `declined-${stamp}@example.com`, method: "Studio pickup — Accra" });
    check(!(await page.getByLabel("Address", { exact: true }).isVisible()), "pickup hides the address fields");
    check((await page.getByTestId("checkout-total").innerText()) === "GH₵1,950", "pickup is free");
    await goToPayment(page);
    await page.getByTestId("sim-decline").click();
    await page.waitForURL("**/checkout?payment=failed");
    check(await seen(page.getByText(/payment was not successful/)), "customer is told the payment failed");
    check((await availableOn(page, slug)) === before, "stock is unchanged after a failed payment");
  });

  /* ─────────────────────────────────────────────────────────────── */
  let customerOrderNumber = "";
  await section("5. Account: register → wishlist → buy → webhook-only confirmation → order history", async () => {
    const ctx = await browser.newContext(desktop);
    const page = watch(await ctx.newPage());
    const email = `adwoa-${stamp}@example.com`;

    // Wishlist as a guest first, to prove it survives sign-up.
    await page.goto(`${BASE}/shop/skirts`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Save Nzulezo Bias Skirt to wishlist" }).click();
    await page.getByRole("button", { name: "Remove Nzulezo Bias Skirt from wishlist" }).waitFor();

    await page.goto(`${BASE}/account/register`, { waitUntil: "networkidle" });
    await page.getByLabel("Full name", { exact: true }).fill("Adwoa Asante");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    check(page.url().endsWith("/account/register") && (await page.locator("#f-password:invalid").count()) === 1, "weak passwords are rejected");
    await page.getByLabel("Password", { exact: true }).fill("a-long-passphrase-2026");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL("**/account");
    check(await seen(page.getByRole("heading", { name: /Hello, Adwoa/ })), "account is created and signed in");

    await page.goto(`${BASE}/wishlist`, { waitUntil: "networkidle" });
    check(await seen(page.getByRole("heading", { name: "Nzulezo Bias Skirt" })), "guest wishlist carried into the account");
    await shot(page, "10-wishlist");

    await page.goto(`${BASE}/account/addresses?new=1`, { waitUntil: "networkidle" });
    await page.getByLabel("Phone", { exact: true }).fill("+233 20 555 0101");
    await page.getByLabel("Address", { exact: true }).fill("4 Ridge Road");
    await page.getByLabel("Town / city", { exact: true }).fill("Kumasi");
    await page.getByRole("button", { name: "Save address" }).click();
    await page.waitForURL("**/account/addresses");
    check((await page.locator("address").first().innerText()).includes("4 Ridge Road"), "delivery address saved");

    const slug = "nzulezo-bias-skirt";
    const before = await availableOn(page, slug);
    await addToBag(page, slug, "M");
    await page.getByRole("heading", { name: "Added to your bag" }).waitFor();
    await page.goto(`${BASE}/checkout`, { waitUntil: "networkidle" });
    check((await page.getByLabel("Email", { exact: true }).inputValue()) === email, "checkout is pre-filled from the account");
    check((await page.getByLabel("Address", { exact: true }).inputValue()) === "4 Ridge Road", "saved address is pre-filled");
    await goToPayment(page);
    // Customer pays but never returns to the shop: only Paystack's webhook tells us.
    await page.locator('button[value="success_no_return"]').click();
    await page.getByText(/only the webhook reached the shop/).waitFor();

    await page.goto(`${BASE}/account/orders`, { waitUntil: "networkidle" });
    const row = page.locator("main li", { hasText: "Nzulezo Bias Skirt" }).first();
    check((await row.innerText()).includes("PAID") || (await row.innerText()).includes("Paid"), "order was confirmed by the signed webhook alone");
    customerOrderNumber = (await row.innerText()).match(/KM-[A-Z0-9]{6}/)?.[0] ?? "";
    check((await availableOn(page, slug)) === before - 1, "webhook-confirmed order reduced inventory");
    await page.goto(`${BASE}/account/orders/${customerOrderNumber}`, { waitUntil: "networkidle" });
    check(await seen(page.getByRole("heading", { name: `Order ${customerOrderNumber}` })), "customer can open the order from their history");
    await shot(page, "11-account-order");

    check((await page.goto(`${BASE}/admin`)).status() === 404, "a signed-in customer cannot open the admin (404)");

    const other = watch(await (await browser.newContext(desktop)).newPage());
    await other.goto(`${BASE}/account/login`, { waitUntil: "networkidle" });
    await other.getByLabel("Email", { exact: true }).fill(email);
    await other.getByLabel("Password", { exact: true }).fill("wrong-password-123");
    await other.getByRole("button", { name: "Sign in" }).click();
    check(await seen(other.getByText("That email and password do not match.")), "wrong password is refused");
  });

  /* ─────────────────────────────────────────────────────────────── */
  await section("6. Admin: product with image → live on storefront → inventory edit → fulfil order → shipping rate", async () => {
    const page = watch(await (await browser.newContext(desktop)).newPage());
    await page.goto(`${BASE}/admin`);
    check(page.url().includes("/account/login"), "signed-out visitors are sent to sign in");
    await adminLogin(page);
    check(await seen(page.getByRole("heading", { name: "Overview" })), "admin dashboard loads");
    check(await seen(page.getByText("Odumase Kimono Jacket")), "dashboard lists the sold-out product");
    await shot(page, "12-admin-dashboard");

    // Create a product, with an uploaded image.
    const imagePath = path.join(SHOTS, "_upload.png");
    await page.screenshot({ path: imagePath, clip: { x: 0, y: 0, width: 800, height: 1000 } });
    await page.goto(`${BASE}/admin/products/new`, { waitUntil: "networkidle" });
    await page.getByLabel("Product name").fill(`Example Dress ${stamp}`);
    await page.locator("#f-description").fill("A demonstration piece created by the automated test to prove products flow through to the storefront.");
    await page.getByLabel("Price (GH₵)").fill("2,500");
    await page.locator("#f-categoryId").selectOption({ label: "Dresses" });
    await page.getByLabel("SKU").fill(`KMS-TEST-${stamp}`);
    await page.getByRole("button", { name: "Remove size XL" }).click();
    await page.getByLabel("Quantity for size S").fill("3");
    await page.getByLabel("Quantity for size M").fill("3");
    await page.getByLabel("Quantity for size L").fill("2");
    check((await page.getByTestId("stock-total").innerText()) === "8", "admin form adds the sizes up (3 + 3 + 2 = 8)");
    await page.getByLabel("Colour 1 name").fill("Terracotta");
    await page.locator("#f-fabric").fill("Deadstock cotton");
    await page.locator("#image-upload").setInputFiles(imagePath);
    await page.getByLabel("Alt text for image 1").waitFor();
    await page.getByLabel("Alt text for image 1").fill("Example dress, front view");
    await shot(page, "13-admin-product-form");
    await page.getByRole("button", { name: "Create product" }).click();
    await page.waitForURL("**/admin/products?saved=*");
    check(await seen(page.getByText(`Example Dress ${stamp}`)), "new product is saved");
    await shot(page, "14-admin-products");

    const slug = `example-dress-${stamp}`;
    const shopper = watch(await (await browser.newContext(desktop)).newPage());
    await shopper.goto(`${BASE}/shop/dresses`, { waitUntil: "networkidle" });
    check(await seen(shopper.getByRole("heading", { name: `Example Dress ${stamp}` })), "product appears in its category on the storefront");
    await shopper.goto(`${BASE}/shop/new-arrivals`, { waitUntil: "networkidle" });
    check(await seen(shopper.getByRole("heading", { name: `Example Dress ${stamp}` })), "…and under New Arrivals");
    await shopper.goto(`${BASE}/shop?q=${stamp}`, { waitUntil: "networkidle" });
    check(await seen(shopper.getByRole("heading", { name: `Example Dress ${stamp}` })), "…and in search");
    check((await availableOn(shopper, slug)) === 8, "storefront shows the total of the sizes (8)");
    check(await shopper.locator('input[name="size"][value="XS"]').isDisabled(), "a size entered as 0 (XS) is shown as sold out");
    const img = shopper.locator('img[alt="Example dress, front view"]').first();
    check((await img.count()) === 1 && (await img.evaluate((el) => el.complete && el.naturalWidth > 0)), "uploaded photograph replaces the placeholder");
    check((await shopper.locator("text=/GH₵2,500/").count()) > 0, "price is shown as entered");
    await shot(shopper, "15-product-with-photo");

    // Inventory edit from the product list.
    await page.goto(`${BASE}/admin/products?q=${stamp}`, { waitUntil: "networkidle" });
    await page.getByLabel(`Example Dress ${stamp} — size M`).fill("1");
    await page.getByRole("button", { name: `Save quantities for Example Dress ${stamp}` }).click();
    await page.getByText("Saved").waitFor();
    check((await availableOn(shopper, slug)) === 6, "changing one size in the product list updates the total (3 + 1 + 2 = 6)");
    await page.goto(`${BASE}/admin/products?q=${stamp}`, { waitUntil: "networkidle" });
    for (const size of ["S", "M", "L"]) await page.getByLabel(`Example Dress ${stamp} — size ${size}`).fill("0");
    await page.getByRole("button", { name: `Save quantities for Example Dress ${stamp}` }).click();
    await page.getByText("Saved").waitFor();
    check((await availableOn(shopper, slug)) === 0, "setting every size to 0 makes it Out of Stock on the storefront");
    await page.goto(`${BASE}/admin/products?filter=out`, { waitUntil: "networkidle" });
    check(await seen(page.getByText(`Example Dress ${stamp}`)), "admin “Sold out” filter lists it");

    // Delete it again.
    await page.goto(`${BASE}/admin/products?q=${stamp}`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Edit" }).click();
    await page.waitForURL("**/admin/products/*");
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Delete product" }).click();
    await page.waitForURL("**/admin/products?deleted=1");
    check((await shopper.goto(`${BASE}/products/${slug}`)).status() === 404, "deleted product is gone from the storefront");

    // Orders.
    await page.goto(`${BASE}/admin/orders`, { waitUntil: "networkidle" });
    check((await page.locator("tbody tr").count()) >= 4, "paid orders are listed");
    await shot(page, "16-admin-orders");
    await page.getByRole("link", { name: customerOrderNumber }).click();
    await page.waitForURL("**/admin/orders/*");
    check(await seen(page.getByText("Adwoa Asante")), "order shows customer details");
    check(await seen(page.getByText(/Payment confirmed by Paystack/)), "order history records the Paystack confirmation");
    check(!(await page.content()).match(/\b\d{4} ?\d{4} ?\d{4} ?\d{4}\b/), "no card numbers anywhere on the order");
    await page.locator("#f-status").selectOption("shipped");
    await page.getByLabel("Tracking number").fill("DHL-1234567890");
    await page.getByRole("button", { name: "Update order" }).click();
    await page.getByText("Order updated.").waitFor();
    await shot(page, "17-admin-order");
    await page.goto(`${BASE}/admin/orders?filter=shipped`, { waitUntil: "networkidle" });
    check(await seen(page.getByRole("link", { name: customerOrderNumber })), "order moved to Shipped");

    // Customers, requests.
    await page.goto(`${BASE}/admin/customers`, { waitUntil: "networkidle" });
    check(await seen(page.getByText("Adwoa Asante")), "customers list shows buyers");
    await page.goto(`${BASE}/admin/requests`, { waitUntil: "networkidle" });
    check(await seen(page.getByText("Esi Boateng")), "design request reached the admin");
    await shot(page, "18-admin-requests");

    // Shipping rates are admin-editable and used at checkout.
    await page.goto(`${BASE}/admin/shipping`, { waitUntil: "networkidle" });
    const accra = page.locator("form").filter({ has: page.locator('input[name="name"][value="Accra & Tema delivery"]') });
    await accra.getByLabel("Price (GH₵)").fill("55");
    await accra.getByRole("button", { name: "Save" }).click();
    await accra.getByText("Saved").waitFor();
    await shopper.goto(`${BASE}/shipping`, { waitUntil: "networkidle" });
    check((await shopper.locator("tr", { hasText: "Accra & Tema delivery" }).innerText()).includes("GH₵55"), "new shipping rate is live on the storefront");
    await accra.getByLabel("Price (GH₵)").fill("40");
    await accra.getByRole("button", { name: "Save" }).click();
    await accra.getByText("Saved").waitFor();

    await page.goto(`${BASE}/admin/imagery`, { waitUntil: "networkidle" });
    check((await page.getByRole("heading", { level: 2 }).count()) >= 6, "imagery slots are listed");
  });

  /* ─────────────────────────────────────────────────────────────── */
  await section("7. Security: endpoints refuse what they should", async () => {
    const api = await browser.newContext();
    const body = JSON.stringify({ event: "charge.success", data: { reference: "KM-FAKE00-x", status: "success", amount: 1, currency: "GHS", id: 1 } });
    let res = await api.request.post(`${BASE}/api/webhooks/paystack`, { data: body, headers: { "content-type": "application/json", "x-paystack-signature": createHmac("sha512", "wrong-key").update(body).digest("hex") } });
    check(res.status() === 401, "webhook with a forged signature is rejected (401)");
    res = await api.request.post(`${BASE}/api/webhooks/paystack`, { data: body, headers: { "content-type": "application/json" } });
    check(res.status() === 401, "webhook without a signature is rejected (401)");
    res = await api.request.post(`${BASE}/admin/upload`, { multipart: { file: { name: "x.png", mimeType: "image/png", buffer: Buffer.from("x") } } });
    check(res.status() === 403, "image upload requires an admin session (403)");
    res = await api.request.get(`${BASE}/checkout/callback?reference=does-not-exist`, { maxRedirects: 0 });
    check(res.status() === 303 && res.headers().location.endsWith("/cart"), "callback with an unknown reference changes nothing");
    res = await api.request.get(`${BASE}/`);
    const headers = res.headers();
    check(!!headers["content-security-policy"] && headers["x-frame-options"] === "DENY" && headers["x-content-type-options"] === "nosniff", "security headers are set");
    const html = await res.text();
    check(!/sk_(test|live)_/.test(html), "no Paystack secret key in page source");
    res = await api.request.get(`${BASE}/media/..%2F..%2F.env`);
    check([400, 404].includes(res.status()), "media route cannot be used to read other files");
  });

  /* ─────────────────────────────────────────────────────────────── */
  await section("8. Every internal link resolves; SEO basics present", async () => {
    const page = watch(await (await browser.newContext(desktop)).newPage());
    const seen = new Set();
    const queue = ["/", "/shop", "/about", "/contact", "/shipping", "/returns", "/size-guide", "/privacy", "/terms", "/cart", "/wishlist", "/account/login", "/account/register", "/account/forgot", "/products/labadi-wrap-dress", "/products/osu-slip-dress", "/products/dodowa-batwing-jacket"];
    const broken = [];
    while (queue.length) {
      const url = queue.shift();
      if (seen.has(url)) continue;
      seen.add(url);
      const res = await page.goto(BASE + url, { waitUntil: "domcontentloaded" });
      if (!res || res.status() >= 400) {
        broken.push(`${url} → ${res?.status()}`);
        continue;
      }
      const links = await page.$$eval("a[href^='/']", (as) => as.map((a) => a.getAttribute("href").split("#")[0]));
      for (const link of links) if (!seen.has(link) && !link.startsWith("/admin") && !link.includes("?") && seen.size + queue.length < 120) queue.push(link);
    }
    check(broken.length === 0, `no broken internal links (${seen.size} pages crawled)`, broken.join(", "));

    await page.goto(`${BASE}/products/labadi-wrap-dress`, { waitUntil: "networkidle" });
    check((await page.title()) === "Labadi Wrap Dress — Kumissa", "product page has its own title");
    check(((await page.locator('meta[name="description"]').getAttribute("content")) ?? "").length > 50, "meta description present");
    check((await page.locator('link[rel="canonical"]').getAttribute("href")).endsWith("/products/labadi-wrap-dress"), "canonical URL present");
    check(!!(await page.locator('meta[property="og:title"]').getAttribute("content")), "Open Graph tags present");
    const ld = await page.$$eval('script[type="application/ld+json"]', (nodes) => nodes.map((n) => n.textContent).join(" "));
    check(ld.includes('"@type":"Product"') && ld.includes("priceCurrency") && ld.includes("schema.org/"), "Product structured data present");
    check((await page.locator("h1").count()) === 1, "exactly one h1");
    const sitemap = await (await page.request.get(`${BASE}/sitemap.xml`)).text();
    check(sitemap.includes("/products/labadi-wrap-dress") && sitemap.includes("/shop/dresses"), "sitemap lists products and categories");
    const robots = await (await page.request.get(`${BASE}/robots.txt`)).text();
    check(robots.includes("Disallow: /admin") && robots.includes("Sitemap:"), "robots.txt blocks private areas and points to the sitemap");
  });

  /* ─────────────────────────────────────────────────────────────── */
  await section("9. Responsive: no horizontal overflow; shop filters and mobile menu work", async () => {
    const pages = ["/", "/shop", "/products/labadi-wrap-dress", "/products/osu-slip-dress", "/about", "/cart", "/contact", "/shipping", "/size-guide", "/account/login"];
    for (const [label, options] of [["mobile-390", mobile], ["tablet-820", { viewport: { width: 820, height: 1180 } }], ["laptop-1280", { viewport: { width: 1280, height: 800 } }], ["desktop-1440", desktop]]) {
      const page = watch(await (await browser.newContext(options)).newPage());
      const overflowing = [];
      for (const url of pages) {
        await page.goto(BASE + url, { waitUntil: "networkidle" });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (overflow > 1) overflowing.push(`${url} (+${overflow}px)`);
        if (["/", "/shop", "/products/labadi-wrap-dress", "/about"].includes(url)) await shot(page, `r-${label}${url === "/" ? "-home" : url.replace(/\//g, "-")}`);
      }
      check(overflowing.length === 0, `${label}: no page scrolls sideways`, overflowing.join(", "));
    }

    const page = watch(await (await browser.newContext(mobile)).newPage());
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("navigation", { name: "Mobile" }).waitFor();
    await shot(page, "r-mobile-menu");
    await page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Trousers" }).click();
    await page.waitForURL("**/shop/trousers");
    check(await seen(page.getByRole("heading", { name: "Trousers", level: 1 })), "mobile menu navigates to a category");

    await page.goto(`${BASE}/shop`, { waitUntil: "networkidle" });
    const all = await page.locator("article").count();
    await page.getByRole("button", { name: /Filter/ }).click();
    await page.getByRole("button", { name: "Terracotta", exact: true }).click();
    await page.waitForURL("**colour=Terracotta**");
    await page.getByLabel("In stock only").click();
    await page.waitForURL("**stock=in**");
    await page.waitForTimeout(400);
    const filtered = await page.locator("article").count();
    check(filtered > 0 && filtered < all, `filters narrow the grid (${all} → ${filtered})`);
    await shot(page, "r-mobile-shop-filters");
    await page.locator("select").first().selectOption("price-asc");
    await page.waitForURL("**sort=price-asc**");
    await page.waitForTimeout(400);
    const prices = (await page.locator("article p:has-text('GH₵')").allInnerTexts()).map((t) => Number(t.replace(/[^\d.]/g, "")));
    check(prices.every((p, i) => i === 0 || p >= prices[i - 1]), "sorting by price orders the grid");

    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByLabel("Search products").fill("linen");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/shop?q=linen");
    check((await page.locator("article").count()) > 0, "search returns matching products");
  });

  await browser.close();

  console.log("\n────────────────────────────────────────");
  if (consoleErrors.length) {
    console.log(`Browser errors (${consoleErrors.length}):`);
    for (const e of [...new Set(consoleErrors)].slice(0, 15)) console.log("  •", e);
  }
  console.log(`${passed} checks passed, ${failures.length} failed${consoleErrors.length ? `, ${consoleErrors.length} browser errors` : ""}`);
  if (failures.length) {
    for (const f of failures) console.log("  ✗", f);
    process.exit(1);
  }
  if (consoleErrors.length) process.exit(1);
})();
