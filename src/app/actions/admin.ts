"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { categories, designRequests, ORDER_STATUSES, productImages, products, shippingMethods, siteImages } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { IMAGE_SLOTS } from "@/lib/imagery-slots";
import { setSizeStock } from "@/lib/inventory";
import { parseMoney } from "@/lib/money";
import { updateOrderStatus } from "@/lib/orders";
import { slugify } from "@/lib/products";
import { deleteImage, isStoredImageUrl } from "@/lib/storage";
import type { FormState } from "./forms";

/**
 * Admin mutations. Every action starts with requireAdmin(): server actions
 * are public HTTP endpoints, so the check must live here and not only in the
 * admin layout.
 */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const intField = (label: string, max = 100000) =>
  z.coerce
    .number({ error: `${label} must be a whole number.` })
    .int(`${label} must be a whole number.`)
    .min(0, `${label} cannot be negative.`)
    .max(max);

const productSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(2, "Give the product a name.").max(120),
  sku: z.string().trim().min(2, "Enter a SKU.").max(40),
  description: z.string().trim().min(10, "Write a short description.").max(4000),
  price: z.string().trim().min(1, "Enter a price."),
  categoryId: z.string().uuid("Choose a category."),
  /** JSON: [{ size: "M", quantity: 2 }, …] — the available pieces in each size. */
  sizeStock: z.string(),
  colours: z.string(),
  fabric: z.string().trim().max(300),
  care: z.string().trim().max(600),
  details: z.string().trim().max(3000),
  editionSize: z.string().trim(),
  placeholderStyle: z.string().trim().max(40),
  images: z.string(),
  isActive: z.string().optional(),
  isFeatured: z.string().optional(),
  isNew: z.string().optional(),
  showIllustration: z.string().optional(),
});

const sizeStockSchema = z
  .array(z.object({ size: z.string().trim().min(1).max(20), quantity: z.number().int().min(0).max(100000) }))
  .min(1)
  .max(20);

export async function saveProductAction(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { ok: false, message: "Please check the highlighted fields.", errors };
  }
  const data = parsed.data;
  const errors: Record<string, string> = {};

  const price = parseMoney(data.price);
  if (price == null || price <= 0) errors.price = "Enter a price in cedis, e.g. 2500.";

  const sizeStock = sizeStockSchema.safeParse(safeJson(data.sizeStock));
  const sizeRows = sizeStock.success ? sizeStock.data : [];
  if (!sizeStock.success) errors.sizeStock = "Add at least one size, each with a whole-number quantity.";
  else if (new Set(sizeRows.map((r) => r.size.toLowerCase())).size !== sizeRows.length) errors.sizeStock = "Each size can only be listed once.";
  const sizes = sizeRows.map((r) => r.size);
  const stock = sizeRows.reduce((sum, r) => sum + r.quantity, 0);

  const colours = z.array(z.object({ name: z.string().trim().min(1).max(40), hex })).max(8).safeParse(safeJson(data.colours));
  if (!colours.success || colours.data.length === 0) errors.colours = "Add at least one colour with a name.";

  const images = z.array(z.object({ url: z.string().refine(isStoredImageUrl), alt: z.string().trim().max(200) })).max(12).safeParse(safeJson(data.images));
  if (!images.success) errors.images = "One of the images could not be saved. Remove it and upload again.";

  const editionSize = data.editionSize === "" ? stock : Number(data.editionSize);
  if (!Number.isInteger(editionSize) || editionSize < 0) errors.editionSize = "Edition size must be a whole number.";

  const [category] = await db.select({ id: categories.id }).from(categories).where(eq(categories.id, data.categoryId));
  if (!category) errors.categoryId = "Choose a category.";

  const id = data.id || null;
  const [skuClash] = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.sku, data.sku), id ? ne(products.id, id) : undefined));
  if (skuClash) errors.sku = "Another product already uses this SKU.";

  if (Object.keys(errors).length || !colours.success || !images.success || price == null) {
    return { ok: false, message: "Please check the highlighted fields.", errors };
  }

  const values = {
    name: data.name,
    sku: data.sku,
    description: data.description,
    price,
    categoryId: data.categoryId,
    sizes,
    colours: colours.data,
    fabric: data.fabric,
    care: data.care,
    details: data.details,
    editionSize: Math.max(editionSize, stock),
    placeholderStyle: data.placeholderStyle || null,
    isActive: !!data.isActive,
    isFeatured: !!data.isFeatured,
    isNew: !!data.isNew,
    showIllustration: !!data.showIllustration,
  };

  let removed: string[] = [];
  const productId = await db.transaction(
    async (tx) => {
      let pid = id;
      if (pid) {
        const updated = await tx.update(products).set(values).where(eq(products.id, pid)).returning({ id: products.id });
        if (updated.length === 0) throw new Error("Product not found.");
        await setSizeStock(tx, pid, sizeRows, "admin_adjustment");
      } else {
        // Unique, readable URL: /products/example-dress
        const base = slugify(data.name) || "piece";
        let slug = base;
        for (let n = 2; (await tx.select({ id: products.id }).from(products).where(eq(products.slug, slug))).length; n++) slug = `${base}-${n}`;
        const [row] = await tx.insert(products).values({ ...values, slug, stock: 0 }).returning({ id: products.id });
        pid = row.id;
        await setSizeStock(tx, pid, sizeRows, "initial");
      }
      const existing = await tx.select({ url: productImages.url }).from(productImages).where(eq(productImages.productId, pid));
      removed = existing.map((e) => e.url).filter((url) => !images.data.some((i) => i.url === url));
      await tx.delete(productImages).where(eq(productImages.productId, pid));
      if (images.data.length) {
        await tx.insert(productImages).values(images.data.map((image, position) => ({ productId: pid!, url: image.url, alt: image.alt, position })));
      }
      return pid;
    },
    { behavior: "immediate" },
  );
  await Promise.all(removed.map(deleteImage));

  revalidatePath("/", "layout");
  redirect(`/admin/products?saved=${productId}`);
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export async function deleteProductAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const images = await db.select({ url: productImages.url }).from(productImages).where(eq(productImages.productId, id));
  // Past orders keep their own copy of the product name, SKU and price.
  await db.delete(products).where(eq(products.id, id));
  await Promise.all(images.map((i) => deleteImage(i.url)));
  revalidatePath("/", "layout");
  redirect("/admin/products?deleted=1");
}

/** Set the pieces on hand for each size, straight from the product list. */
export async function quickStockAction(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = z.string().uuid().safeParse(formData.get("id"));
  const rows = sizeStockSchema.safeParse(safeJson(String(formData.get("sizeStock") ?? "")));
  if (!id.success || !rows.success) return { ok: false, message: "Enter a whole number for each size." };
  await db.transaction(
    async (tx) => {
      const [product] = await tx.select({ sizes: products.sizes, editionSize: products.editionSize }).from(products).where(eq(products.id, id.data));
      if (!product) return;
      // Only quantities change here; the list of sizes is edited on the product itself.
      const quantities = product.sizes.map((size) => ({ size, quantity: rows.data.find((r) => r.size === size)?.quantity ?? 0 }));
      await setSizeStock(tx, id.data, quantities, "admin_adjustment");
      const total = quantities.reduce((sum, r) => sum + r.quantity, 0);
      // An edition can never be smaller than what is on the shelf.
      if (product.editionSize < total) await tx.update(products).set({ editionSize: total }).where(eq(products.id, id.data));
    },
    { behavior: "immediate" },
  );
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved" };
}

export async function updateOrderStatusAction(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({
      id: z.string().uuid(),
      status: z.enum(ORDER_STATUSES),
      trackingNumber: z.string().trim().max(80).optional(),
      note: z.string().trim().max(500).optional(),
      restock: z.string().optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Choose a status." };
  try {
    await updateOrderStatus(parsed.data.id, parsed.data.status, {
      trackingNumber: parsed.data.trackingNumber,
      note: parsed.data.note,
      restock: !!parsed.data.restock,
    });
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not update the order." };
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
  return { ok: true, message: "Order updated." };
}

export async function saveShippingMethodAction(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({
      id: z.string().uuid(),
      name: z.string().trim().min(2).max(80),
      description: z.string().trim().max(200),
      eta: z.string().trim().max(60),
      price: z.string().trim(),
      isActive: z.string().optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the fields." };
  const price = parsed.data.price === "" ? 0 : parseMoney(parsed.data.price);
  if (price == null) return { ok: false, message: "Enter a price in cedis, e.g. 950." };
  await db
    .update(shippingMethods)
    .set({ name: parsed.data.name, description: parsed.data.description, eta: parsed.data.eta, price, isActive: !!parsed.data.isActive })
    .where(eq(shippingMethods.id, parsed.data.id));
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved" };
}

export async function updateRequestStatusAction(formData: FormData) {
  await requireAdmin();
  const parsed = z.object({ id: z.string().uuid(), status: z.enum(["new", "contacted", "closed"]) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  await db.update(designRequests).set({ status: parsed.data.status }).where(eq(designRequests.id, parsed.data.id));
  revalidatePath("/admin", "layout");
}

const slotKeys = IMAGE_SLOTS.map((s) => s.key) as [string, ...string[]];

export async function setSiteImageAction(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({ slot: z.enum(slotKeys), url: z.string().refine(isStoredImageUrl), alt: z.string().trim().max(200) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Upload an image first." };
  const [previous] = await db.select().from(siteImages).where(eq(siteImages.slot, parsed.data.slot));
  await db
    .insert(siteImages)
    .values(parsed.data)
    .onConflictDoUpdate({ target: siteImages.slot, set: { url: parsed.data.url, alt: parsed.data.alt } });
  if (previous && previous.url !== parsed.data.url) await deleteImage(previous.url);
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved" };
}

export async function clearSiteImageAction(formData: FormData) {
  await requireAdmin();
  const slot = String(formData.get("slot") ?? "");
  const [previous] = await db.select().from(siteImages).where(eq(siteImages.slot, slot));
  if (!previous) return;
  await db.delete(siteImages).where(eq(siteImages.slot, slot));
  await deleteImage(previous.url);
  revalidatePath("/", "layout");
}
