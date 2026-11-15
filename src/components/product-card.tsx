import Link from "next/link";
import { availabilityLabel, cx } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import type { ProductSummary } from "@/lib/products";
import { ProductMedia, mediaCount } from "./product-media";
import { WishlistButton } from "./wishlist-button";

export function ProductCard({
  product,
  saved,
  sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw",
  priority,
}: {
  product: ProductSummary;
  saved: boolean;
  sizes?: string;
  priority?: boolean;
}) {
  const soldOut = product.available <= 0;
  const scarce = !soldOut && product.available <= 3;
  return (
    <article className="group relative">
      <Link href={`/products/${product.slug}`} className="block focus-visible:outline-offset-4">
        <div className="relative aspect-[4/5] overflow-hidden bg-sand">
          <div className={cx("absolute inset-0 transition-opacity duration-500", soldOut && "opacity-60")}>
            <ProductMedia product={product} index={0} sizes={sizes} priority={priority} />
          </div>
          {mediaCount(product) > 1 && (
            <div className="absolute inset-0 hidden opacity-0 transition-opacity duration-500 group-hover:opacity-100 md:block">
              <ProductMedia product={product} index={1} sizes={sizes} />
            </div>
          )}
          {soldOut ? (
            <span className="eyebrow absolute inset-x-0 bottom-0 bg-indigo-900 py-2.5 text-center text-paper">Sold out</span>
          ) : (
            product.isNew && <span className="eyebrow absolute left-3 top-3 bg-paper px-2.5 py-1.5">New</span>
          )}
        </div>
        <div className="mt-3.5 flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <h3 className="text-[0.9375rem] leading-snug">{product.name}</h3>
          <p className={cx("shrink-0 text-[0.9375rem]", soldOut && "text-stone")}>{formatMoney(product.price)}</p>
        </div>
        <p className={cx("eyebrow mt-1.5", soldOut ? "text-stone" : scarce ? "text-clay-700" : "text-stone")}>
          {availabilityLabel(product.available, product.editionSize)}
        </p>
      </Link>
      <div className="absolute right-1 top-1">
        <WishlistButton productId={product.id} productName={product.name} saved={saved} />
      </div>
    </article>
  );
}

export function ProductGrid({ products, savedIds, priorityCount = 0 }: { products: ProductSummary[]; savedIds: string[]; priorityCount?: number }) {
  const saved = new Set(savedIds);
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 md:gap-y-14 xl:grid-cols-4">
      {products.map((product, i) => (
        <li key={product.id}>
          <ProductCard product={product} saved={saved.has(product.id)} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}
