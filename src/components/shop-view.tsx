import Link from "next/link";
import { Suspense } from "react";
import { getWishlistIds } from "@/lib/cart";
import { cx } from "@/lib/format";
import { getOwner } from "@/lib/guest";
import { getCategories, getFacets, listProducts, SORTS, type SortKey } from "@/lib/products";
import { ProductGrid } from "./product-card";
import { ShopToolbar } from "./shop-toolbar";

export type ShopSearchParams = Record<string, string | string[] | undefined>;

const list = (value: string | string[] | undefined) => (value == null ? [] : Array.isArray(value) ? value : [value]).filter(Boolean).slice(0, 12);
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export async function ShopView({
  title,
  intro,
  categorySlug,
  onlyNew,
  searchParams,
}: {
  title: string;
  intro: string;
  categorySlug?: string;
  onlyNew?: boolean;
  searchParams: ShopSearchParams;
}) {
  const q = one(searchParams.q).trim().slice(0, 80);
  const sort = (one(searchParams.sort) in SORTS ? one(searchParams.sort) : "newest") as SortKey;
  const [min, max] = one(searchParams.price).split("-").map((v) => (v ? Number(v) * 100 : undefined));

  const [products, categories, facets, savedIds] = await Promise.all([
    listProducts({
      category: categorySlug,
      onlyNew,
      q: q || undefined,
      sizes: list(searchParams.size),
      colours: list(searchParams.colour),
      inStockOnly: one(searchParams.stock) === "in",
      minPrice: Number.isFinite(min) ? min : undefined,
      maxPrice: Number.isFinite(max) ? max : undefined,
      sort,
    }),
    getCategories(),
    getFacets(),
    getWishlistIds(await getOwner()),
  ]);

  const current = onlyNew ? "new-arrivals" : (categorySlug ?? "");
  const tabs = [
    { slug: "", name: "All" },
    { slug: "new-arrivals", name: "New arrivals" },
    ...categories.map((c) => ({ slug: c.slug, name: c.name })),
  ];

  return (
    <div className="container-page pb-24 pt-10 md:pt-16">
      <header className="max-w-3xl">
        {q ? (
          <>
            <p className="eyebrow text-stone">Search results</p>
            <h1 className="display mt-4 text-5xl md:text-7xl">“{q}”</h1>
            <p className="mt-5 text-ink/75">
              {products.length === 0 ? "Nothing matched your search." : `${products.length} ${products.length === 1 ? "piece" : "pieces"} found.`}{" "}
              <Link href={current ? `/shop/${current}` : "/shop"} className="link">
                Clear search
              </Link>
            </p>
          </>
        ) : (
          <>
            <p className="eyebrow text-stone">
              <Link href="/shop" className="link-quiet">
                Shop
              </Link>
              {current && <span aria-hidden> / </span>}
              {current && tabs.find((t) => t.slug === current)?.name}
            </p>
            <h1 className="display mt-4 text-5xl md:text-7xl">{title}</h1>
            <p className="mt-5 max-w-xl text-ink/75">{intro}</p>
          </>
        )}
      </header>

      <nav aria-label="Categories" className="no-scrollbar -mx-5 mt-10 overflow-x-auto px-5 md:mx-0 md:px-0">
        <ul className="flex gap-7 whitespace-nowrap">
          {tabs.map((tab) => (
            <li key={tab.slug}>
              <Link
                href={(tab.slug ? `/shop/${tab.slug}` : "/shop") + (q ? `?q=${encodeURIComponent(q)}` : "")}
                aria-current={tab.slug === current ? "page" : undefined}
                className={cx("eyebrow link-quiet block py-3", tab.slug !== current && "text-stone hover:text-ink")}
              >
                {tab.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Suspense>
        <ShopToolbar sizes={facets.sizes} colours={facets.colours} sorts={SORTS} resultCount={products.length} />
      </Suspense>

      {products.length > 0 ? (
        <div className="mt-10">
          <ProductGrid products={products} savedIds={savedIds} priorityCount={4} />
        </div>
      ) : (
        <div className="py-24 text-center">
          <p className="display text-3xl">Nothing here just now.</p>
          <p className="mx-auto mt-4 max-w-md text-ink/75">
            Try removing a filter or searching for something else. Our editions are small, so the collection changes often.
          </p>
          <Link href="/shop" className="btn btn-outline mt-8">
            View all pieces
          </Link>
        </div>
      )}
    </div>
  );
}
