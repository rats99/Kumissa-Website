import "server-only";
import { and, asc, desc, eq, gt, gte, inArray, like, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, productImages, products, type ProductColour } from "@/db/schema";
import { getSizeAvailability } from "./inventory";

/**
 * Pieces a customer can buy right now: stock on hand minus pieces currently
 * held for other customers who are on the payment page.
 */
export const availableSql = sql<number>`MAX(0, ${products.stock} - COALESCE((
  SELECT SUM(r.quantity) FROM stock_reservations r
  WHERE r.product_id = ${products.id} AND r.expires_at > (unixepoch('subsec') * 1000)
), 0))`;

export type ProductImage = { url: string; alt: string };

export type ProductSummary = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  price: number;
  stock: number;
  available: number;
  editionSize: number;
  sizes: string[];
  colours: ProductColour[];
  fabric: string;
  isNew: boolean;
  isActive: boolean;
  placeholderStyle: string | null;
  showIllustration: boolean;
  categorySlug: string;
  categoryName: string;
  images: ProductImage[];
};

export type ProductDetail = ProductSummary & {
  /** Pieces available right now in each size, e.g. { M: 2, L: 2 }. */
  sizeStock: Record<string, number>;
  description: string;
  care: string;
  details: string;
  categoryId: string;
  isFeatured: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const summaryColumns = {
  id: products.id,
  slug: products.slug,
  sku: products.sku,
  name: products.name,
  price: products.price,
  stock: products.stock,
  available: availableSql,
  editionSize: products.editionSize,
  sizes: products.sizes,
  colours: products.colours,
  fabric: products.fabric,
  isNew: products.isNew,
  isActive: products.isActive,
  placeholderStyle: products.placeholderStyle,
  showIllustration: products.showIllustration,
  categorySlug: categories.slug,
  categoryName: categories.name,
};

async function attachImages<T extends { id: string }>(rows: T[]): Promise<(T & { images: ProductImage[] })[]> {
  if (rows.length === 0) return [];
  const images = await db
    .select({ productId: productImages.productId, url: productImages.url, alt: productImages.alt })
    .from(productImages)
    .where(inArray(productImages.productId, rows.map((r) => r.id)))
    .orderBy(asc(productImages.position));
  const byProduct = new Map<string, ProductImage[]>();
  for (const { productId, url, alt } of images) {
    const list = byProduct.get(productId) ?? [];
    list.push({ url, alt });
    byProduct.set(productId, list);
  }
  return rows.map((r) => ({ ...r, images: byProduct.get(r.id) ?? [] }));
}

export const SORTS = {
  newest: "Newest",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
  name: "Name, A–Z",
} as const;
export type SortKey = keyof typeof SORTS;

export type ProductFilters = {
  category?: string;
  q?: string;
  sizes?: string[];
  colours?: string[];
  inStockOnly?: boolean;
  onlyNew?: boolean;
  featured?: boolean;
  lowStock?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sort?: SortKey;
  limit?: number;
  excludeId?: string;
  includeInactive?: boolean;
};

export async function listProducts(filters: ProductFilters = {}): Promise<ProductSummary[]> {
  const where: (SQL | undefined)[] = [];
  if (!filters.includeInactive) where.push(eq(products.isActive, true));
  if (filters.category) where.push(eq(categories.slug, filters.category));
  if (filters.onlyNew) where.push(eq(products.isNew, true));
  if (filters.featured) where.push(eq(products.isFeatured, true));
  if (filters.excludeId) where.push(ne(products.id, filters.excludeId));
  if (filters.minPrice != null) where.push(gte(products.price, filters.minPrice));
  if (filters.maxPrice != null) where.push(lte(products.price, filters.maxPrice));
  if (filters.inStockOnly) where.push(gt(availableSql, 0));
  if (filters.lowStock) where.push(and(gt(availableSql, 0), lte(availableSql, 3)));
  if (filters.q) {
    const term = `%${filters.q.replace(/[%_]/g, "")}%`;
    where.push(
      or(
        like(products.name, term),
        like(products.description, term),
        like(products.fabric, term),
        like(products.sku, term),
        like(categories.name, term),
        like(sql`${products.colours}`, term),
      ),
    );
  }
  if (filters.sizes?.length) {
    where.push(
      sql`EXISTS (SELECT 1 FROM product_stock ps WHERE ps.product_id = ${products.id} AND ps.quantity > 0 AND ps.size IN ${filters.sizes})`,
    );
  }
  if (filters.colours?.length) {
    where.push(
      sql`EXISTS (SELECT 1 FROM json_each(${products.colours}) WHERE json_extract(json_each.value, '$.name') IN ${filters.colours})`,
    );
  }

  const order =
    filters.sort === "price-asc"
      ? [asc(products.price)]
      : filters.sort === "price-desc"
        ? [desc(products.price)]
        : filters.sort === "name"
          ? [asc(products.name)]
          : [desc(products.isNew), desc(products.createdAt), asc(products.name)];

  const query = db
    .select(summaryColumns)
    .from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(and(...where))
    .orderBy(...order);
  const rows = await (filters.limit ? query.limit(filters.limit) : query);
  return attachImages(rows);
}

export async function getProductBySlug(slug: string, includeInactive = false): Promise<ProductDetail | null> {
  const rows = await db
    .select({
      ...summaryColumns,
      description: products.description,
      care: products.care,
      details: products.details,
      categoryId: products.categoryId,
      isFeatured: products.isFeatured,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(and(eq(products.slug, slug), includeInactive ? undefined : eq(products.isActive, true)))
    .limit(1);
  const [product] = await attachImages(rows);
  if (!product) return null;
  const sizeStock = (await getSizeAvailability([product.id])).get(product.id) ?? {};
  return { ...product, sizeStock };
}

export async function getProductsByIds(ids: string[]): Promise<ProductSummary[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select(summaryColumns)
    .from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(and(inArray(products.id, ids), eq(products.isActive, true)));
  const withImages = await attachImages(rows);
  return ids.map((id) => withImages.find((p) => p.id === id)).filter((p): p is ProductSummary => Boolean(p));
}

export async function getCategories() {
  return db.select().from(categories).orderBy(asc(categories.position));
}

export async function getCategoryBySlug(slug: string) {
  const rows = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  return rows[0] ?? null;
}

/** Distinct sizes and colours across active products, for the shop filters. */
export async function getFacets() {
  const rows = await db
    .select({ sizes: products.sizes, colours: products.colours })
    .from(products)
    .where(eq(products.isActive, true));
  const sizeOrder = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
  const sizes = [...new Set(rows.flatMap((r) => r.sizes))].sort((a, b) => {
    const ia = sizeOrder.indexOf(a);
    const ib = sizeOrder.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b, undefined, { numeric: true });
  });
  const colourMap = new Map<string, ProductColour>();
  for (const c of rows.flatMap((r) => r.colours)) if (!colourMap.has(c.name)) colourMap.set(c.name, c);
  const colours = [...colourMap.values()].sort((a, b) => a.name.localeCompare(b.name));
  return { sizes, colours };
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
