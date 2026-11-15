import { asc, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin-product-form";
import { PageHeader } from "@/components/admin-ui";
import { PLACEHOLDER_STYLES } from "@/components/plate";
import { db } from "@/db";
import { productImages, products, productStock, stockMovements } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { getCategories } from "@/lib/products";

export const metadata = { title: "Edit product" };

const REASONS = { initial: "Initial quantity", sale: "Sold", admin_adjustment: "Adjusted by admin", refund_restock: "Returned to stock" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [[product], images, categories, movements, stockRows] = await Promise.all([
    db.select().from(products).where(eq(products.id, id)),
    db.select({ url: productImages.url, alt: productImages.alt }).from(productImages).where(eq(productImages.productId, id)).orderBy(asc(productImages.position)),
    getCategories(),
    db.select().from(stockMovements).where(eq(stockMovements.productId, id)).orderBy(desc(stockMovements.createdAt)).limit(20),
    db.select().from(productStock).where(eq(productStock.productId, id)),
  ]);
  if (!product) notFound();

  return (
    <>
      <PageHeader
        title={product.name}
        description={`${product.sku} · ${product.stock} of ${product.editionSize} pieces on hand`}
        action={
          <Link href={`/products/${product.slug}`} className="eyebrow link" target="_blank">
            View on storefront ↗
          </Link>
        }
      />
      <ProductForm
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        placeholderStyles={PLACEHOLDER_STYLES}
        product={{
          id: product.id,
          name: product.name,
          sku: product.sku,
          description: product.description,
          price: (product.price / 100).toString(),
          categoryId: product.categoryId,
          sizeStock: product.sizes.map((size) => ({ size, quantity: stockRows.find((r) => r.size === size)?.quantity ?? 0 })),
          colours: product.colours,
          fabric: product.fabric,
          care: product.care,
          details: product.details,
          editionSize: product.editionSize,
          placeholderStyle: product.placeholderStyle ?? "",
          images,
          isActive: product.isActive,
          isFeatured: product.isFeatured,
          isNew: product.isNew,
          showIllustration: product.showIllustration,
        }}
      />
      <section aria-labelledby="movements" className="mt-14 max-w-2xl">
        <h2 id="movements" className="mb-3 font-display text-2xl">
          Stock history
        </h2>
        <ul className="divide-y divide-line border-y border-line text-[0.9375rem]">
          {movements.map((m) => (
            <li key={m.id} className="grid grid-cols-[4rem_1fr_auto] gap-4 py-2.5">
              <span className={m.delta < 0 ? "text-clay-700" : "text-indigo-600"}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>
              <span>
                {REASONS[m.reason]}
                {m.size && ` · size ${m.size}`} <span className="text-stone">→ {m.stockAfter} on hand</span>
              </span>
              <span className="text-sm text-stone">{formatDateTime(m.createdAt)}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
