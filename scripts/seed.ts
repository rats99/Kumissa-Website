/**
 * Seeds the database.
 *
 *   npm run db:seed              essentials + demo catalogue (if no products exist)
 *   npm run db:seed -- --no-demo essentials only (categories, shipping, admin)
 *
 * Safe to run more than once: existing rows are left untouched.
 */
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { hashPassword } from "../src/lib/password";
import { client, db, schema } from "./db";

const { categories, productImages, products, productStock, shippingMethods, siteImages, stockMovements, users } = schema;
const cedis = (amount: number) => Math.round(amount * 100);

const CATEGORIES = [
  { slug: "dresses", name: "Dresses", description: "Wrap, column and shirt dresses, cut to move and made in small editions." },
  { slug: "tops", name: "Tops", description: "Shirts, blouses and structured tops that carry a whole outfit." },
  { slug: "trousers", name: "Trousers", description: "Tailored and wide-leg trousers with a clean, long line." },
  { slug: "skirts", name: "Skirts", description: "Bias, pleated and column skirts in considered lengths." },
  { slug: "sets", name: "Sets", description: "Two pieces cut from the same cloth, to wear together or apart." },
  { slug: "outerwear", name: "Outerwear", description: "Blazers, dusters and light layers for cooler rooms and evenings." },
];

const SHIPPING = [
  { code: "pickup-accra", name: "Studio pickup — Accra", carrier: "Kumissa", zone: "pickup", price: 0, eta: "Ready in 1–2 working days", description: "Collect from our Accra studio. We will message you to arrange a time." },
  { code: "gh-accra", name: "Accra & Tema delivery", carrier: "Local courier", zone: "ghana", price: cedis(40), eta: "1–2 working days", description: "Door-to-door courier within Greater Accra." },
  { code: "gh-nationwide", name: "Nationwide delivery", carrier: "Local courier", zone: "ghana", price: cedis(70), eta: "2–4 working days", description: "Courier delivery to all other regions of Ghana." },
  { code: "dhl-west-africa", name: "DHL Express — West Africa", carrier: "DHL Express", zone: "west_africa", price: cedis(650), eta: "3–5 working days", description: "Tracked and signed for." },
  { code: "dhl-africa", name: "DHL Express — Africa", carrier: "DHL Express", zone: "africa", price: cedis(850), eta: "4–6 working days", description: "Tracked and signed for." },
  { code: "dhl-europe", name: "DHL Express — UK & Europe", carrier: "DHL Express", zone: "europe", price: cedis(950), eta: "3–6 working days", description: "Tracked and signed for. Import duties may apply on delivery." },
  { code: "dhl-north-america", name: "DHL Express — USA & Canada", carrier: "DHL Express", zone: "north_america", price: cedis(1100), eta: "4–7 working days", description: "Tracked and signed for. Import duties may apply on delivery." },
  { code: "dhl-rest-of-world", name: "DHL Express — Rest of world", carrier: "DHL Express", zone: "rest_of_world", price: cedis(1300), eta: "5–8 working days", description: "Tracked and signed for. Import duties may apply on delivery." },
] as const;

const C = {
  terracotta: { name: "Terracotta", hex: "#B4532D" },
  cobalt: { name: "Cobalt", hex: "#1B34C9" },
  denim: { name: "Indigo Denim", hex: "#1F2A47" },
  violet: { name: "Midnight Violet", hex: "#3A2B7C" },
  indigo: { name: "Indigo", hex: "#1D2C5E" },
  ivory: { name: "Ivory", hex: "#EFE7D8" },
  sand: { name: "Sand", hex: "#D4BF9E" },
  olive: { name: "Olive", hex: "#6B6B3A" },
  ochre: { name: "Ochre", hex: "#C48A2C" },
  black: { name: "Black", hex: "#1D1C1F" },
  sky: { name: "Sky", hex: "#9DB4D8" },
  chocolate: { name: "Chocolate", hex: "#4A2E23" },
  clayPink: { name: "Clay Pink", hex: "#D9A58E" },
  forest: { name: "Forest", hex: "#2F4A3A" },
};

const CARE = {
  cotton: "Cool machine wash with similar colours, or hand wash. Line dry in shade. Warm iron on the reverse.",
  silk: "Dry clean, or hand wash cold with a gentle detergent. Do not wring. Cool iron on the reverse.",
  linen: "Cool machine wash on a gentle cycle. Line dry. Linen softens with wear; iron while slightly damp.",
  suiting: "Dry clean only. Steam to refresh between wears. Store on a shaped hanger.",
  viscose: "Hand wash cold or use a delicate cycle. Reshape while damp and dry flat. Cool iron.",
};

const SIZES = ["XS", "S", "M", "L", "XL"];

type Seed = {
  name: string; cat: string; code: string; style: string; price: number; colours: { name: string; hex: string }[];
  fabric: string; care: string; edition: number; stock: number; isNew?: boolean; featured?: boolean;
  description: string; details: string[]; sizes?: string[];
  /** Photographs from scripts/seed-assets, shown before the illustration. */
  photos?: { file: string; alt: string }[];
};

/** Kumissa's own reference photographs, used for the pieces they show and for the campaign slots. */
const PHOTO = {
  cobaltFront: "cobalt-jacket-bubble-skirt-front.webp",
  cobaltSide: "cobalt-jacket-bubble-skirt-side.webp",
  tieDyeSide: "tie-dye-draped-dress-side.webp",
};

const SITE_PHOTOS = [
  { slot: "home-hero", file: PHOTO.cobaltFront, alt: "Model in a cobalt satin batwing jacket and an iridescent violet bubble skirt" },
  { slot: "home-hero-inset", file: PHOTO.tieDyeSide, alt: "Model in a draped indigo tie-dye shirt dress, seen from the side" },
  { slot: "home-story", file: PHOTO.cobaltSide, alt: "Side view of a cobalt batwing jacket worn with a bubble skirt" },
];

/** Spread a total across sizes, middle sizes first — e.g. 4 over XS–XL → M 1, S 1, L 1, XS 1. */
function spreadStock(sizes: string[], total: number) {
  const order = ["M", "S", "L", "XS", "XL"].filter((s) => sizes.includes(s));
  const cycle = order.length ? order : sizes;
  const quantities = Object.fromEntries(sizes.map((s) => [s, 0]));
  for (let i = 0; i < total; i++) quantities[cycle[i % cycle.length]]++;
  return sizes.map((size) => ({ size, quantity: quantities[size] }));
}

const uploadDir = process.env.UPLOAD_DIR ?? "./data/uploads";
const stored = new Map<string, string>();

/** Copies a seed photograph into the upload folder (once) and returns its /media URL. */
async function storePhoto(file: string) {
  const existing = stored.get(file);
  if (existing) return existing;
  const data = await sharp(path.join("scripts/seed-assets", file)).webp({ quality: 88 }).toBuffer();
  const name = `${randomBytes(12).toString("hex")}.webp`;
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, name), data);
  stored.set(file, `/media/${name}`);
  return `/media/${name}`;
}

const PRODUCTS: Seed[] = [
  { name: "Ho Eyelet Maxi Dress", cat: "dresses", code: "DR", style: "dress-maxi", price: 2900, colours: [C.denim], fabric: "Deadstock indigo denim — 100% cotton", care: CARE.cotton, edition: 10, stock: 6, isNew: true, featured: true,
    description: "A sleeveless denim dress with a sculpted bodice and a skirt that sweeps to the floor. Contrast topstitching follows every panel, and polished eyelets are set by hand through the hem.",
    details: ["Fitted, panelled bodice with a sweetheart seam", "Two-way zip at centre front", "Side seam pockets", "Full-length, flared skirt", "Hand-set metal eyelets"] },
  { name: "Dodowa Batwing Jacket", cat: "outerwear", code: "OW", style: "top-batwing", price: 2250, colours: [C.cobalt], fabric: "Deadstock duchess satin — 100% polyester", care: CARE.silk, edition: 8, stock: 4, isNew: true, featured: true,
    photos: [{ file: PHOTO.cobaltFront, alt: "Dodowa Batwing Jacket in cobalt satin, front view, worn with the Legon Bubble Skirt" }, { file: PHOTO.cobaltSide, alt: "Dodowa Batwing Jacket in cobalt satin, side view showing the batwing sleeve" }],
    description: "A cropped zip jacket with a deep batwing sleeve that falls like a cape and gathers into a narrow cuff. In a cobalt satin with real weight and a quiet shine.",
    details: ["Stand collar with a two-way zip", "Batwing sleeve gathered into an elasticated cuff", "Elasticated hem, cropped at the waist", "Unlined"] },
  { name: "Legon Bubble Skirt", cat: "skirts", code: "SK", style: "skirt-bubble", price: 1450, colours: [C.violet], fabric: "Deadstock two-tone jacquard — 62% polyester, 38% viscose", care: CARE.suiting, edition: 8, stock: 5, isNew: true,
    photos: [{ file: PHOTO.cobaltSide, alt: "Legon Bubble Skirt in midnight violet jacquard, side view" }, { file: PHOTO.cobaltFront, alt: "Legon Bubble Skirt in midnight violet jacquard, front view, worn with the Dodowa Batwing Jacket" }],
    description: "A short bubble skirt set into a deep, shaped yoke. The jacquard shifts between blue and violet as it moves; there were eleven metres of it.",
    details: ["Deep V-shaped yoke at the waist", "Gathered bubble hem, fully lined", "Concealed back zip", "Sits above the knee"] },
  { name: "Anloga Draped Shirt Dress", cat: "dresses", code: "DR", style: "dress-drape", price: 2700, colours: [{ name: "Indigo Tie-Dye", hex: "#2740B8" }], fabric: "Deadstock hand-dyed viscose crepe — 100% viscose", care: CARE.viscose, edition: 7, stock: 4, isNew: true, featured: true,
    photos: [{ file: PHOTO.tieDyeSide, alt: "Anloga Draped Shirt Dress in indigo tie-dye, side view showing the drape and split hem" }],
    description: "A shirt dress that turns into a drape. A collared, button-front bodice with ruched sleeves falls into a gathered skirt that wraps the hip and opens at the hem, with a pale eyelet panel at the waist.",
    details: ["Shirt collar and button front", "Ruched short sleeve", "Contrast broderie panel at the waist", "Draped, asymmetric skirt with a side split", "The dye pattern differs slightly on every piece"] },
  { name: "Kpando Waistcoat & Palazzo Set", cat: "sets", code: "ST", style: "set-palazzo", price: 2850, colours: [C.terracotta, C.denim], fabric: "Deadstock linen — 100% linen", care: CARE.linen, edition: 8, stock: 5, featured: true,
    description: "A close-cut waistcoat with a peplum back and a palazzo trouser with a very full, floor-length leg. Cut from a single lot of washed linen.",
    details: ["Set of two: waistcoat and trouser", "Waistcoat with V neck and peplum back", "High-rise trouser with an extra-wide leg", "Side seam pockets"] },
  { name: "Labadi Wrap Dress", cat: "dresses", code: "DR", style: "dress-wrap", price: 2450, colours: [C.cobalt], fabric: "Deadstock cotton sateen — 97% cotton, 3% elastane", care: CARE.cotton, edition: 12, stock: 5, isNew: true, featured: true,
    description: "A true wrap dress with a deep V neckline, a defined waist and a skirt that opens as you walk. Cut from a single roll of cobalt cotton sateen with a soft, dry lustre.",
    details: ["True wrap with internal tie and side fastening", "Elbow-length sleeves with turned cuffs", "Midi length; falls mid-calf on most heights", "Unlined; opaque", "Model reference: size S, 176 cm"] },
  { name: "Aburi Column Dress", cat: "dresses", code: "DR", style: "dress-slip", price: 2150, colours: [C.terracotta], fabric: "Deadstock silk-blend satin — 62% silk, 38% viscose", care: CARE.silk, edition: 8, stock: 2, featured: true,
    description: "A long, bias-cut column that skims rather than clings. The satin was the last eighteen metres from a mill run, enough for eight dresses and no more.",
    details: ["Cut on the bias for a fluid line", "Fine adjustable straps", "Straight neckline with a soft cowl at the back", "Ankle length", "Unlined"] },
  { name: "Keta Shirt Dress", cat: "dresses", code: "DR", style: "dress-shirt", price: 1950, colours: [C.ivory], fabric: "Deadstock cotton poplin — 100% cotton", care: CARE.cotton, edition: 14, stock: 9, isNew: true,
    description: "A crisp shirt dress with a proper collar, a full button front and a self belt you can leave at home. Roomy through the body, precise at the shoulder.",
    details: ["Point collar and full button placket", "Removable self-fabric belt", "Side seam pockets", "Midi length with a straight hem", "Corozo nut buttons"] },
  { name: "Osu Slip Dress", cat: "dresses", code: "DR", style: "dress-slip", price: 1650, colours: [C.indigo], fabric: "Deadstock viscose crepe — 100% viscose", care: CARE.viscose, edition: 10, stock: 0,
    description: "The easiest dress we make. A matte crepe slip with enough weight to hang cleanly, in an indigo so deep it reads as ink.",
    details: ["Bias cut", "Adjustable straps", "Midi length", "Unlined; opaque in this colour"] },
  { name: "Busua Wrap Dress", cat: "dresses", code: "DR", style: "dress-wrap", price: 2300, colours: [C.ochre], fabric: "Deadstock linen blend — 55% linen, 45% viscose", care: CARE.linen, edition: 9, stock: 6,
    description: "Our wrap shape in a linen blend with a dry hand and an easy drape. The ochre is a mill colour we have not been able to find again.",
    details: ["True wrap with internal tie", "Elbow-length sleeves", "Midi length", "Unlined"] },

  { name: "Ada Poplin Shirt", cat: "tops", code: "TP", style: "top-shirt", price: 980, colours: [C.sky, C.ivory], fabric: "Deadstock cotton poplin — 100% cotton", care: CARE.cotton, edition: 20, stock: 13, isNew: true,
    description: "A boxy, slightly oversized shirt with a dropped shoulder and a single chest pocket. Made in two poplins that arrived in the same lot.",
    details: ["Relaxed, boxy fit — take your usual size", "Dropped shoulder, deep cuffs", "Single chest pocket", "Straight hem with side vents"] },
  { name: "Elmina Corset Top", cat: "tops", code: "TP", style: "top-cami", price: 1150, colours: [C.terracotta], fabric: "Deadstock cotton twill — 100% cotton", care: CARE.cotton, edition: 10, stock: 3, featured: true,
    description: "A structured top with princess seams and light boning at the side, built to sit close without being tight. Finishes just below the natural waist.",
    details: ["Panelled bodice with light side boning", "Concealed zip at centre back", "Fine straps, adjustable", "Fully lined in cotton"] },
  { name: "Axim Draped Blouse", cat: "tops", code: "TP", style: "top-blouse", price: 1250, colours: [C.clayPink], fabric: "Deadstock silk-blend crepe de chine — 70% silk, 30% viscose", care: CARE.silk, edition: 8, stock: 4,
    description: "A fluid blouse with a soft V neck, a neck tie and full sleeves gathered into a narrow cuff. Tuck it in or let it fall.",
    details: ["V neck with self tie", "Full sleeve, buttoned cuff", "Relaxed fit", "Slightly sheer"] },
  { name: "Anomabo Camisole", cat: "tops", code: "TP", style: "top-cami", price: 720, colours: [C.ivory], fabric: "Deadstock satin — 100% viscose", care: CARE.viscose, edition: 15, stock: 11,
    description: "A clean camisole in ivory satin. Cut a little longer in the body so it stays tucked, with French seams throughout.",
    details: ["Bias cut", "Adjustable straps", "French seams", "Hip length"] },

  { name: "Volta Wide-Leg Trouser", cat: "trousers", code: "TR", style: "trouser-wide", price: 1480, colours: [C.indigo], fabric: "Deadstock wool-blend suiting — 54% polyester, 44% wool, 2% elastane", care: CARE.suiting, edition: 12, stock: 7, isNew: true, featured: true,
    description: "A high-waisted trouser with a long, wide leg and a pressed crease. Tailored through the hip so the volume starts where it should.",
    details: ["High rise with a curved waistband", "Zip fly with hook and bar", "Slant pockets; one welt pocket at back", "Extra length in the hem for heels or alterations"] },
  { name: "Ridge Tailored Trouser", cat: "trousers", code: "TR", style: "trouser-tailored", price: 1380, colours: [C.black], fabric: "Deadstock stretch suiting — 68% polyester, 28% viscose, 4% elastane", care: CARE.suiting, edition: 16, stock: 10,
    description: "A straight, slightly tapered trouser that works as hard as a pair of jeans. Mid rise, clean front, no fuss.",
    details: ["Mid rise", "Tapered leg, ankle length", "Slant pockets", "Belt loops"] },
  { name: "Kokrobite Linen Trouser", cat: "trousers", code: "TR", style: "trouser-wide", price: 1250, colours: [C.sand], fabric: "Deadstock linen — 100% linen", care: CARE.linen, edition: 10, stock: 1,
    description: "A wide, easy trouser in a mid-weight linen that holds a line. The waistband is flat at the front and elasticated at the back.",
    details: ["Flat front, elasticated back waist", "Wide leg, full length", "Side seam pockets", "Unlined"] },
  { name: "Tamale Cigarette Trouser", cat: "trousers", code: "TR", style: "trouser-tailored", price: 1320, colours: [C.terracotta], fabric: "Deadstock cotton drill — 98% cotton, 2% elastane", care: CARE.cotton, edition: 8, stock: 5,
    description: "A narrow trouser in terracotta cotton drill. Sits at the natural waist and finishes just above the ankle.",
    details: ["High rise", "Slim, cropped leg", "Concealed side zip", "Back darts for a close fit"] },

  { name: "Nzulezo Bias Skirt", cat: "skirts", code: "SK", style: "skirt-aline", price: 1180, colours: [C.cobalt], fabric: "Deadstock satin — 100% viscose", care: CARE.viscose, edition: 10, stock: 6, isNew: true,
    description: "A bias-cut midi with a narrow waistband and a hem that moves. Wear it with the Ada shirt and flat sandals.",
    details: ["Bias cut", "Concealed side zip", "Midi length", "Unlined"] },
  { name: "Akosombo Pleated Midi", cat: "skirts", code: "SK", style: "skirt-pleated", price: 1350, colours: [C.olive], fabric: "Deadstock crepe — 100% polyester", care: CARE.viscose, edition: 9, stock: 0,
    description: "Knife pleats set by hand into a flat yoke, so the skirt sits smooth over the hip before it opens.",
    details: ["Flat yoke with knife pleats", "Concealed side zip", "Midi length", "Lined to the knee"] },
  { name: "Shai Column Skirt", cat: "skirts", code: "SK", style: "skirt-column", price: 1100, colours: [C.chocolate], fabric: "Deadstock cotton twill — 100% cotton", care: CARE.cotton, edition: 12, stock: 8,
    description: "A long, straight skirt with a walking slit at the side. Structured enough for the office, simple enough for the weekend.",
    details: ["High waist with darts", "Side slit", "Ankle length", "Concealed back zip"] },
  { name: "Wli Pleated Skirt", cat: "skirts", code: "SK", style: "skirt-pleated", price: 1400, colours: [C.ivory], fabric: "Deadstock cotton-silk voile — 80% cotton, 20% silk", care: CARE.silk, edition: 7, stock: 3,
    description: "Fine pleats in a cotton-silk voile that catches the light. Fully lined, and lighter than it looks.",
    details: ["Flat yoke with fine pleats", "Concealed side zip", "Midi length", "Fully lined in cotton"] },

  { name: "Kakum Co-ord Set", cat: "sets", code: "ST", style: "set", price: 2650, colours: [C.terracotta], fabric: "Deadstock linen blend — 55% linen, 45% viscose", care: CARE.linen, edition: 8, stock: 4, isNew: true, featured: true,
    description: "A cropped camp-collar shirt and a wide trouser cut from the same terracotta cloth. Sold as a set; worn however you like.",
    details: ["Set of two: shirt and trouser", "Cropped, boxy shirt with camp collar", "High-rise wide-leg trouser with side pockets", "Top and bottom can be ordered in the same size only"] },
  { name: "Akuapem Shirt Set", cat: "sets", code: "ST", style: "set", price: 2400, colours: [C.sky], fabric: "Deadstock cotton poplin — 100% cotton", care: CARE.cotton, edition: 10, stock: 6,
    description: "A short-sleeved shirt and matching trouser in pale blue poplin. Crisp on day one, softer every wash after.",
    details: ["Set of two: shirt and trouser", "Short-sleeved shirt with a straight hem", "Elasticated-back trouser", "Corozo nut buttons"] },
  { name: "Sogakope Lounge Set", cat: "sets", code: "ST", style: "set", price: 2200, colours: [C.forest], fabric: "Deadstock viscose twill — 100% viscose", care: CARE.viscose, edition: 6, stock: 2,
    description: "A fluid shirt and trouser in deep green twill. Made for travelling, staying in, and everything between.",
    details: ["Set of two: shirt and trouser", "Relaxed shirt with notch collar", "Drawstring wide-leg trouser", "Side seam pockets"] },

  { name: "Cantonments Blazer", cat: "outerwear", code: "OW", style: "blazer", price: 2950, colours: [C.indigo], fabric: "Deadstock wool-blend suiting — 54% polyester, 44% wool, 2% elastane", care: CARE.suiting, edition: 10, stock: 5, featured: true,
    description: "A single-breasted blazer with a strong shoulder and a long, clean lapel. Cut from the same roll as the Volta trouser, should you want the suit.",
    details: ["Single-breasted, two buttons", "Lightly structured shoulder", "Jetted pockets", "Half lined", "Matches the Volta Wide-Leg Trouser"] },
  { name: "Odumase Kimono Jacket", cat: "outerwear", code: "OW", style: "kimono", price: 1850, colours: [C.ochre], fabric: "Deadstock cotton jacquard — 100% cotton", care: CARE.cotton, edition: 6, stock: 1, isNew: true,
    description: "An open jacket with a wide, square sleeve and a clean band at the front. The jacquard has a small tonal weave you notice up close.",
    details: ["Open front with facing band", "Wide square sleeve", "Hip length", "Unlined with bound seams"], sizes: ["S", "M", "L"] },
  { name: "Nungua Duster Coat", cat: "outerwear", code: "OW", style: "coat", price: 3400, colours: [C.sand], fabric: "Deadstock cotton gabardine — 100% cotton", care: CARE.suiting, edition: 6, stock: 3,
    description: "A long, light coat with a notched lapel and a tie belt. Throw it over a dress in the evening or wear it closed as a dress of its own.",
    details: ["Notched lapel", "Self tie belt", "Patch pockets", "Calf length", "Unlined"] },
  { name: "Wa Cropped Blazer", cat: "outerwear", code: "OW", style: "blazer", price: 2600, colours: [C.terracotta], fabric: "Deadstock cotton drill — 98% cotton, 2% elastane", care: CARE.suiting, edition: 8, stock: 6,
    description: "A shorter, sharper blazer in terracotta drill. Pairs with the Tamale trouser — they were cut from the same cloth.",
    details: ["Single-breasted", "Cropped at the high hip", "Jetted pockets", "Half lined"] },
];

const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function main() {
  const demo = !process.argv.includes("--no-demo");

  await db.insert(categories).values(CATEGORIES.map((c, i) => ({ ...c, position: i }))).onConflictDoNothing();
  await db.insert(shippingMethods).values(SHIPPING.map((s, i) => ({ ...s, position: i }))).onConflictDoNothing();
  console.log("✓ Categories and shipping methods");

  // Admin account
  const email = (process.env.ADMIN_EMAIL ?? "admin@kumissa.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? (process.env.NODE_ENV === "production" ? "" : "kumissa-admin");
  if (!password) {
    console.log("! ADMIN_PASSWORD is not set — skipped creating the admin account.");
  } else {
    const [existing] = await db.select().from(users).where(eq(users.email, email));
    if (existing) {
      await db.update(users).set({ role: "admin" }).where(eq(users.id, existing.id));
      console.log(`✓ Admin already exists: ${email}`);
    } else {
      await db.insert(users).values({ email, name: "Kumissa Admin", role: "admin", passwordHash: await hashPassword(password) });
      console.log(`✓ Admin created: ${email}${process.env.ADMIN_PASSWORD ? "" : "  (development password: kumissa-admin — change it!)"}`);
    }
  }

  // Demo catalogue
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(products);
  if (!demo || count > 0) {
    console.log(count > 0 ? "• Products already exist — demo catalogue skipped." : "• Demo catalogue skipped.");
  } else {
    const cats = await db.select().from(categories);
    const catId = Object.fromEntries(cats.map((c) => [c.slug, c.id]));
    const counters: Record<string, number> = {};
    const now = Date.now();
    for (const [i, p] of PRODUCTS.entries()) {
      counters[p.code] = (counters[p.code] ?? 0) + 1;
      // New arrivals get the most recent dates so "Newest" sorting is meaningful.
      const createdAt = new Date(now - (p.isNew ? i : 60 + i) * 86_400_000);
      const sizeStock = spreadStock(p.sizes ?? SIZES, p.stock);
      const [row] = await db
        .insert(products)
        .values({
          slug: slugify(p.name),
          sku: `KMS-${p.code}-${String(counters[p.code]).padStart(3, "0")}`,
          name: p.name,
          description: p.description,
          price: cedis(p.price),
          categoryId: catId[p.cat],
          sizes: p.sizes ?? SIZES,
          colours: p.colours,
          fabric: p.fabric,
          care: p.care,
          details: p.details.join("\n"),
          stock: p.stock,
          editionSize: p.edition,
          isNew: !!p.isNew,
          isFeatured: !!p.featured,
          placeholderStyle: p.style,
          // Photographed pieces keep their illustration in the gallery as well.
          showIllustration: !!p.photos,
          createdAt,
        })
        .returning({ id: products.id });
      await db.insert(productStock).values(sizeStock.map((s) => ({ productId: row.id, ...s })));
      const initial = sizeStock.filter((s) => s.quantity > 0);
      if (initial.length) {
        await db.insert(stockMovements).values(
          initial.map((s) => ({ productId: row.id, size: s.size, delta: s.quantity, stockAfter: p.stock, reason: "initial" as const, createdAt })),
        );
      }
      for (const [position, photo] of (p.photos ?? []).entries()) {
        await db.insert(productImages).values({ productId: row.id, url: await storePhoto(photo.file), alt: photo.alt, position });
      }
    }
    for (const photo of SITE_PHOTOS) {
      await db.insert(siteImages).values({ slot: photo.slot, url: await storePhoto(photo.file), alt: photo.alt }).onConflictDoNothing();
    }
    console.log(`✓ ${PRODUCTS.length} demo products`);
  }
  client.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
