import { inArray } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";
import { QuickStockForm } from "@/components/admin-inline-forms";
import { PageHeader, StockBadge, Table, Tabs } from "@/components/admin-ui";
import { ProductMedia } from "@/components/product-media";
import { db } from "@/db";
import { productStock } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { listProducts } from "@/lib/products";

export const metadata = { title: "Products" };

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string; saved?: string; deleted?: string }> }) {
  await requireAdmin();
  const { filter = "", q = "", saved, deleted } = await searchParams;
  const all = await listProducts({ includeInactive: true, sort: "name", q: q.trim() || undefined });
  const groups = {
    "": all,
    low: all.filter((p) => p.stock > 0 && p.stock <= 3),
    out: all.filter((p) => p.stock <= 0),
    inactive: all.filter((p) => !p.isActive),
  };
  const rows = groups[filter as keyof typeof groups] ?? all;
  const stockRows = rows.length ? await db.select().from(productStock).where(inArray(productStock.productId, rows.map((p) => p.id))) : [];

  return (
    <>
      <PageHeader
        title="Products"
        description="Add, edit and remove products. Type the pieces you have in each size and press Save — the total updates itself."
        action={
          <Link href="/admin/products/new" className="btn btn-primary btn-sm">
            Add product
          </Link>
        }
      />
      {(saved || deleted) && (
        <p role="status" className="mb-5 border-l-2 border-indigo-600 py-2 pl-4 text-sm text-indigo-800">
          {deleted ? "Product deleted." : "Product saved. It is live on the storefront now."}
        </p>
      )}
      <form className="mb-5 flex max-w-md gap-2" role="search">
        <label htmlFor="product-search" className="sr-only">
          Search products
        </label>
        <input id="product-search" type="search" name="q" defaultValue={q} placeholder="Search by name, SKU or fabric" className="field !min-h-11" />
        <button type="submit" className="btn btn-outline btn-sm !min-h-11">
          Search
        </button>
      </form>
      <Tabs
        base="/admin/products"
        current={filter}
        tabs={[
          { key: "", label: "All", count: groups[""].length },
          { key: "low", label: "Low stock", count: groups.low.length },
          { key: "out", label: "Sold out", count: groups.out.length },
          { key: "inactive", label: "Inactive", count: groups.inactive.length },
        ]}
      />
      <Table head={["Product", "Category", "Price", "Stock level", "Available per size", ""]} empty={rows.length === 0}>
        {rows.map((p) => (
          <tr key={p.id} className={p.isActive ? "" : "opacity-60"}>
            <td className="px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="relative aspect-[4/5] w-11 shrink-0 overflow-hidden bg-sand">
                  {p.images[0] ? <Image src={p.images[0].url} alt="" fill sizes="44px" className="object-cover" /> : <ProductMedia product={p} sizes="44px" />}
                </div>
                <div className="min-w-0">
                  <Link href={`/admin/products/${p.id}`} className="font-medium underline-offset-4 hover:underline">
                    {p.name}
                  </Link>
                  <span className="block text-sm text-stone">
                    {p.sku}
                    {!p.isActive && " · Inactive"}
                    {p.images.length === 0 && " · No photos yet"}
                  </span>
                </div>
              </div>
            </td>
            <td className="px-4 py-3">{p.categoryName}</td>
            <td className="px-4 py-3 whitespace-nowrap">{formatMoney(p.price)}</td>
            <td className="px-4 py-3">
              <StockBadge stock={p.stock} />
              {p.available !== p.stock && <span className="mt-1 block text-xs text-stone">{p.stock - p.available} held in checkout</span>}
            </td>
            <td className="px-4 py-3">
              <QuickStockForm
                id={p.id}
                name={p.name}
                sizeStock={p.sizes.map((size) => ({ size, quantity: stockRows.find((r) => r.productId === p.id && r.size === size)?.quantity ?? 0 }))}
              />
              <span className="mt-1 block text-xs text-stone">Edition of {p.editionSize}</span>
            </td>
            <td className="px-4 py-3 text-right">
              <Link href={`/admin/products/${p.id}`} className="eyebrow link">
                Edit
              </Link>
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
