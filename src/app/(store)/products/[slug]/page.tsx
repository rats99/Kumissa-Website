import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronIcon } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import { ProductMedia, isIllustration, mediaCount } from "@/components/product-media";
import { PurchasePanel } from "@/components/purchase-panel";
import { RequestDesign } from "@/components/request-design";
import { WishlistButton } from "@/components/wishlist-button";
import { getCurrentUser } from "@/lib/auth";
import { getWishlistIds } from "@/lib/cart";
import { availabilityLabel, cx } from "@/lib/format";
import { getOwner } from "@/lib/guest";
import { formatMoney } from "@/lib/money";
import { getProductBySlug, listProducts } from "@/lib/products";

type Props = { params: Promise<{ slug: string }> };

const appUrl = process.env.APP_URL ?? "http://localhost:3000";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return {};
  const description = `${product.description} ${product.fabric ? `Made from ${product.fabric.split("—")[0].trim().toLowerCase()}.` : ""} Edition of ${product.editionSize}.`.slice(0, 300);
  return {
    title: product.name,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      type: "website",
      title: `${product.name} — Kumissa`,
      description,
      url: `/products/${product.slug}`,
      images: product.images[0] ? [{ url: product.images[0].url, alt: product.images[0].alt || product.name }] : undefined,
    },
  };
}

function Accordion({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="group border-b border-line" open={open}>
      <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-3">
        <span className="eyebrow">{title}</span>
        <ChevronIcon width={16} height={16} className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-6 text-[0.9375rem] leading-relaxed text-ink/80">{children}</div>
    </details>
  );
}

export default async function ProductPage({ params }: Props) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();

  const [related, more, savedIds, user] = await Promise.all([
    listProducts({ category: product.categorySlug, excludeId: product.id, limit: 4 }),
    listProducts({ excludeId: product.id, inStockOnly: true, limit: 8 }),
    getWishlistIds(await getOwner()),
    getCurrentUser(),
  ]);
  const saved = new Set(savedIds);
  // Fill up "related" with other pieces if the category is small.
  const relatedProducts = [...related, ...more.filter((p) => !related.some((r) => r.id === p.id))].slice(0, 4);

  const soldOut = product.available <= 0;
  const edition = Math.max(product.editionSize, product.available);
  const frames = mediaCount(product);
  const hasPhotos = product.images.length > 0;
  const details = product.details.split("\n").map((l) => l.trim()).filter(Boolean);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: product.description,
      sku: product.sku,
      category: product.categoryName,
      color: product.colours.map((c) => c.name).join(", "),
      material: product.fabric,
      brand: { "@type": "Brand", name: "Kumissa" },
      image: product.images.map((i) => new URL(i.url, appUrl).toString()),
      offers: {
        "@type": "Offer",
        url: `${appUrl}/products/${product.slug}`,
        priceCurrency: "GHS",
        price: (product.price / 100).toFixed(2),
        availability: soldOut ? "https://schema.org/SoldOut" : product.available <= 3 ? "https://schema.org/LimitedAvailability" : "https://schema.org/InStock",
        itemCondition: "https://schema.org/NewCondition",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Shop", item: `${appUrl}/shop` },
        { "@type": "ListItem", position: 2, name: product.categoryName, item: `${appUrl}/shop/${product.categorySlug}` },
        { "@type": "ListItem", position: 3, name: product.name },
      ],
    },
  ];

  return (
    <>
      <div className="container-page max-lg:!px-0 lg:grid lg:grid-cols-12 lg:gap-10 lg:pt-8 xl:gap-16">
        {/* ── Gallery ── */}
        <div className="lg:col-span-7">
          <ul className="no-scrollbar flex snap-x snap-mandatory gap-1 overflow-x-auto lg:grid lg:grid-cols-2 lg:gap-3 lg:overflow-visible" aria-label="Product images">
            {Array.from({ length: frames }, (_, i) => (
              <li key={i} className={cx("relative aspect-[4/5] w-[86vw] shrink-0 snap-center overflow-hidden bg-sand lg:w-auto", frames === 1 && "w-full")}>
                <ProductMedia
                  product={product}
                  index={i}
                  priority={i === 0}
                  sizes="(min-width: 1024px) 30vw, 86vw"
                  label={
                    !isIllustration(product, i)
                      ? undefined
                      : hasPhotos
                        ? ["Illustration", `Fabric — ${product.colours[0]?.name ?? ""}`][i - product.images.length]
                        : ["Front — photography to follow", "Detail — photography to follow", `Fabric — ${product.colours[0]?.name ?? ""}`][i]
                  }
                />
              </li>
            ))}
            {frames % 2 === 1 && (
              <li className="hidden aspect-[4/5] flex-col justify-between bg-clay-600 p-8 text-paper lg:flex xl:p-10">
                <p className="eyebrow text-paper/70">Edition note</p>
                <p className="display text-[clamp(1.75rem,2.6vw,2.75rem)] leading-[1.08]">
                  One roll of cloth. <em>{edition} pieces.</em> No second run.
                </p>
                <p className="text-sm text-paper/80">{product.sku}</p>
              </li>
            )}
          </ul>
        </div>

        {/* ── Details ── */}
        <div className="px-5 pb-4 pt-8 md:px-10 lg:col-span-5 lg:px-0 lg:pt-2">
          <div className="lg:sticky lg:top-36">
            <nav aria-label="Breadcrumb" className="eyebrow text-stone">
              <Link href="/shop" className="link-quiet">
                Shop
              </Link>
              <span aria-hidden> / </span>
              <Link href={`/shop/${product.categorySlug}`} className="link-quiet">
                {product.categoryName}
              </Link>
            </nav>
            <h1 className="display mt-4 text-[clamp(2.25rem,3.6vw,3.25rem)]">{product.name}</h1>
            <p className="mt-3 text-xl">{formatMoney(product.price)}</p>

            {/* Edition counter: real stock, one mark per piece */}
            <div className="mt-6 border-y border-line py-4" aria-live="polite">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <p className={cx("eyebrow", soldOut ? "text-stone" : product.available <= 3 ? "text-clay-700" : "text-ink")}>
                  {soldOut ? "Out of stock" : `Available: ${product.available} ${product.available === 1 ? "piece" : "pieces"}`}
                </p>
                <p className="eyebrow text-stone">Edition of {edition}</p>
              </div>
              {edition <= 40 && (
                <div className="mt-3 flex gap-1" role="img" aria-label={`${availabilityLabel(product.available, edition)}. ${edition - product.available} of ${edition} sold.`}>
                  {Array.from({ length: edition }, (_, i) => (
                    <span key={i} className={cx("h-1.5 flex-1", i < product.available ? "bg-clay-500" : "bg-line")} />
                  ))}
                </div>
              )}
            </div>

            <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink/85">{product.description}</p>

            <div className="mt-8">
              <PurchasePanel productId={product.id} sizes={product.sizes} colours={product.colours} available={product.available} sizeStock={product.sizeStock} />
            </div>

            {soldOut && (
              <div className="mt-6">
                <RequestDesign productId={product.id} productName={product.name} defaultName={user?.name} defaultEmail={user?.email} />
              </div>
            )}

            <div className="mt-3">
              <WishlistButton productId={product.id} productName={product.name} saved={saved.has(product.id)} variant="button" />
            </div>

            <div className="mt-10 border-t border-line">
              {details.length > 0 && (
                <Accordion title="Details & fit" open>
                  <ul className="space-y-1.5">
                    {details.map((line) => (
                      <li key={line} className="relative pl-5 before:absolute before:left-0 before:top-[0.7em] before:h-px before:w-2.5 before:bg-clay-500">
                        {line}
                      </li>
                    ))}
                  </ul>
                </Accordion>
              )}
              {(product.fabric || product.care) && (
                <Accordion title="Fabric & care">
                  <dl className="space-y-4">
                    {product.fabric && (
                      <div>
                        <dt className="font-medium text-ink">Fabric</dt>
                        <dd>{product.fabric}</dd>
                      </div>
                    )}
                    {product.care && (
                      <div>
                        <dt className="font-medium text-ink">Care</dt>
                        <dd>{product.care}</dd>
                      </div>
                    )}
                  </dl>
                </Accordion>
              )}
              <Accordion title="Limited by the fabric, not by design">
                <p>
                  This piece is cut from deadstock fabric — surplus cloth that already existed before we designed with it. The length of the roll
                  allowed for {edition} {edition === 1 ? "piece" : "pieces"}, so that is how many we made.
                </p>
                <p className="mt-3">
                  Once they are sold we cannot produce more in this fabric.{" "}
                  <Link href="/about#deadstock" className="underline underline-offset-4">
                    More on how we work
                  </Link>
                  .
                </p>
              </Accordion>
              <Accordion title="Shipping & returns">
                <p>
                  Delivery within Ghana in 1–4 working days, or collect from our Accra studio. International orders ship with DHL Express.
                  Shipping is calculated at checkout.
                </p>
                <p className="mt-3">
                  Unworn pieces may be returned within 14 days of delivery. See{" "}
                  <Link href="/shipping" className="underline underline-offset-4">
                    shipping
                  </Link>{" "}
                  and{" "}
                  <Link href="/returns" className="underline underline-offset-4">
                    returns
                  </Link>
                  .
                </p>
              </Accordion>
            </div>
            <p className="eyebrow mt-6 text-stone">Ref. {product.sku}</p>
          </div>
        </div>
      </div>

      {relatedProducts.length > 0 && (
        <section aria-labelledby="related" className="container-page py-20 md:py-28">
          <div className="flex items-end justify-between gap-6 border-t border-line pt-6">
            <h2 id="related" className="display text-3xl md:text-4xl">
              You may also like
            </h2>
            <Link href={`/shop/${product.categorySlug}`} className="eyebrow link mb-1 shrink-0">
              More {product.categoryName.toLowerCase()}
            </Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {relatedProducts.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} saved={saved.has(p.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
