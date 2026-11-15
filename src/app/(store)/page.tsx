import Link from "next/link";
import { EditorialMedia } from "@/components/editorial-media";
import { ArrowIcon } from "@/components/icons";
import { Plate } from "@/components/plate";
import { ProductCard } from "@/components/product-card";
import { ProductMedia } from "@/components/product-media";
import { getWishlistIds } from "@/lib/cart";
import { availabilityLabel } from "@/lib/format";
import { getOwner } from "@/lib/guest";
import { formatMoney } from "@/lib/money";
import { getCategories, listProducts } from "@/lib/products";

const CATEGORY_BACKDROPS = ["studio", "sand", "mist", "studio", "sand", "mist"] as const;

export default async function HomePage() {
  const [newArrivals, featured, lastPieces, categories, all, savedIds] = await Promise.all([
    listProducts({ onlyNew: true, inStockOnly: true, limit: 4 }),
    listProducts({ featured: true, limit: 5 }),
    listProducts({ lowStock: true, limit: 5 }),
    getCategories(),
    listProducts(),
    getWishlistIds(await getOwner()),
  ]);
  const saved = new Set(savedIds);
  // Prefer a photographed piece so the caption matches the campaign image.
  const hero = featured.find((p) => p.available > 0 && p.images.length > 0) ?? featured.find((p) => p.available > 0) ?? all[0];
  const inset = featured.find((p) => p.id !== hero?.id && p.available > 0) ?? all[1];
  const edit = featured.filter((p) => p.id !== hero?.id).slice(0, 4);
  const firstByCategory = new Map(categories.map((c) => [c.slug, all.find((p) => p.categorySlug === c.slug)]));

  return (
    <>
      {/* ── Hero ── */}
      <section className="grid lg:min-h-[calc(100svh-11.25rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="order-2 flex flex-col justify-center px-5 py-12 md:px-10 lg:order-1 lg:py-16 xl:pl-16 xl:pr-12">
          <p className="eyebrow animate-fade-up text-stone">Womenswear · Accra · Limited editions</p>
          <h1 className="display mt-6 animate-fade-up text-[clamp(3rem,6.6vw,6.75rem)] [animation-delay:80ms]">
            Limited by the fabric, <em className="text-clay-600">not by design.</em>
          </h1>
          <p className="mt-7 max-w-md animate-fade-up text-[1.0625rem] leading-relaxed text-ink/80 [animation-delay:160ms]">
            Kumissa makes womenswear from deadstock fabric. Each design is cut until its cloth runs out — so every piece belongs to a small,
            numbered edition that cannot be repeated.
          </p>
          <div className="mt-9 flex animate-fade-up flex-wrap items-center gap-x-8 gap-y-5 [animation-delay:240ms]">
            <Link href="/shop/new-arrivals" className="btn btn-primary">
              Shop new arrivals
            </Link>
            <Link href="/about" className="eyebrow link">
              Our approach
            </Link>
          </div>
        </div>
        <div className="relative order-1 lg:order-2">
          <div className="relative aspect-[4/5] h-full w-full overflow-hidden bg-clay-500 lg:aspect-auto lg:min-h-[36rem]">
            <EditorialMedia
              slot="home-hero"
              sizes="(min-width: 1024px) 55vw, 100vw"
              priority
              fallback={hero && <ProductMedia product={hero} sizes="(min-width: 1024px) 55vw, 100vw" backdrop="clay" priority />}
            />
          </div>
          {inset && (
            <div className="absolute -left-16 bottom-14 hidden aspect-[4/5] w-[15rem] overflow-hidden border-[10px] border-bone bg-sand lg:block xl:w-[17rem]">
              <EditorialMedia
                slot="home-hero-inset"
                sizes="280px"
                fallback={<ProductMedia product={inset} sizes="280px" backdrop="sand" />}
              />
            </div>
          )}
          {hero && (
            <Link
              href={`/products/${hero.slug}`}
              className="absolute bottom-0 right-0 flex items-center gap-5 bg-bone px-5 py-3.5 text-sm transition-colors hover:bg-paper md:px-6"
            >
              <span>
                <span className="block font-display text-lg leading-tight">{hero.name}</span>
                <span className="eyebrow mt-1 block text-clay-700">{availabilityLabel(hero.available, hero.editionSize)}</span>
              </span>
              <ArrowIcon />
            </Link>
          )}
        </div>
      </section>

      {/* ── Statement ── */}
      <section className="container-page py-20 text-center md:py-28">
        <p className="eyebrow text-clay-700">The idea</p>
        <p className="display mx-auto mt-6 max-w-4xl text-[clamp(1.75rem,3.6vw,3.25rem)] leading-[1.15]">
          We make clothes from fabric that already exists. When a roll is finished, <em>so is the edition</em> — no reprints, no surplus,
          nothing made just in case.
        </p>
      </section>

      {/* ── New arrivals ── */}
      <section aria-labelledby="new-arrivals" className="container-page pb-20 md:pb-28">
        <div className="flex items-end justify-between gap-6 border-t border-line pt-6">
          <h2 id="new-arrivals" className="display text-4xl md:text-5xl">
            New arrivals
          </h2>
          <Link href="/shop/new-arrivals" className="eyebrow link mb-1.5 shrink-0">
            View all
          </Link>
        </div>
        <ul className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:px-0">
          {newArrivals.map((product) => (
            <li key={product.id} className="w-[64vw] shrink-0 snap-start xs:w-[46vw] md:w-auto">
              <ProductCard product={product} saved={saved.has(product.id)} sizes="(min-width: 768px) 25vw, 64vw" />
            </li>
          ))}
        </ul>
      </section>

      {/* ── Deadstock story ── */}
      <section aria-labelledby="approach" className="bg-indigo-900 text-paper">
        <div className="container-page grid gap-12 py-20 md:py-28 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <div className="relative aspect-[4/5] overflow-hidden bg-clay-600">
              <EditorialMedia
                slot="home-approach"
                sizes="(min-width: 1024px) 40vw, 100vw"
                fallback={<Plate style="dress-slip" view="swatch" colour="#b9562f" className="absolute inset-0 h-full w-full" title="Terracotta cloth; photography to follow" />}
              />
            </div>
          </div>
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="eyebrow text-clay-400">Deadstock, explained</p>
            <h2 id="approach" className="display mt-5 text-[clamp(2.5rem,5vw,4.5rem)]">
              Made from what <em>already exists.</em>
            </h2>
            <p className="mt-6 max-w-xl text-[1.0625rem] leading-relaxed text-paper/80">
              Deadstock is fabric left over from mills and larger production runs — good cloth without a purpose. We build each Kumissa
              edition around a roll we have found, rather than ordering new fabric to fit a plan.
            </p>
            <ol className="mt-10 divide-y divide-paper/15 border-y border-paper/15">
              {[
                ["Found, not ordered", "Every edition begins with a specific roll of deadstock fabric. The cloth comes first; the design answers it."],
                ["Cut until it is finished", "The length of the roll sets the number of pieces. Eighteen metres might become eight dresses. We do not stretch it."],
                ["Then it is gone", "When the fabric ends, the edition ends. A shape may return in another cloth, but never as the same piece."],
              ].map(([title, body], i) => (
                <li key={title} className="grid gap-x-8 gap-y-1 py-6 md:grid-cols-[3rem_14rem_1fr]">
                  <span className="font-display text-xl text-clay-400">0{i + 1}</span>
                  <h3 className="font-display text-xl">{title}</h3>
                  <p className="text-[0.9375rem] leading-relaxed text-paper/75">{body}</p>
                </li>
              ))}
            </ol>
            <div className="mt-9">
              <Link href="/about" className="btn btn-light">
                Read our approach
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Categories ── */}
      <section aria-labelledby="categories" className="container-page py-20 md:py-28">
        <div className="flex items-end justify-between gap-6">
          <h2 id="categories" className="display text-4xl md:text-5xl">
            Shop by category
          </h2>
          <Link href="/shop" className="eyebrow link mb-1.5 shrink-0">
            All pieces
          </Link>
        </div>
        <ul className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 xl:grid-cols-6">
          {categories.map((category, i) => {
            const sample = firstByCategory.get(category.slug);
            return (
              <li key={category.id} className="w-[44vw] shrink-0 snap-start md:w-auto">
                <Link href={`/shop/${category.slug}`} className="group block">
                  <div className="relative aspect-[3/4] overflow-hidden bg-sand">
                    <div className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-[1.04]">
                      {sample && <ProductMedia product={sample} sizes="(min-width: 1280px) 16vw, (min-width: 768px) 33vw, 44vw" backdrop={CATEGORY_BACKDROPS[i % 6]} />}
                    </div>
                  </div>
                  <p className="mt-3 flex items-baseline justify-between">
                    <span className="font-display text-xl">{category.name}</span>
                    <span className="eyebrow text-stone">{all.filter((p) => p.categorySlug === category.slug).length}</span>
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── The edit ── */}
      {edit.length > 0 && (
        <section aria-labelledby="edit" className="container-page pb-20 md:pb-28">
          <div className="grid gap-10 border-t border-line pt-6 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-4">
              <h2 id="edit" className="display text-4xl md:text-5xl">
                The <em>edit</em>
              </h2>
              <p className="mt-5 max-w-sm text-ink/80">
                Pieces we keep reaching for this season — tailored shapes in cloth that will not come round again.
              </p>
              <Link href="/shop" className="btn btn-outline mt-8">
                Shop the collection
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:col-span-8">
              {edit.map((product, i) => (
                <li key={product.id} className={i % 2 === 1 ? "md:mt-16" : ""}>
                  <ProductCard product={product} saved={saved.has(product.id)} sizes="(min-width: 1024px) 30vw, 50vw" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── Last pieces: real remaining quantities ── */}
      {lastPieces.length > 0 && (
        <section aria-labelledby="last-pieces" className="bg-sand">
          <div className="container-page grid gap-10 py-20 md:py-24 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-4">
              <p className="eyebrow text-clay-700">Nearly gone</p>
              <h2 id="last-pieces" className="display mt-4 text-4xl md:text-5xl">
                The last of <em>the roll</em>
              </h2>
              <p className="mt-5 max-w-sm text-ink/80">
                These numbers are real. They are what is left of each edition in our studio today, and they will not be topped up.
              </p>
            </div>
            <ul className="border-t border-ink/20 lg:col-span-8">
              {lastPieces.map((product) => (
                <li key={product.id} className="border-b border-ink/20">
                  <Link href={`/products/${product.slug}`} className="group grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 py-5 md:grid-cols-[1.4fr_1fr_auto_1.5rem]">
                    <span className="font-display text-2xl transition-colors group-hover:text-clay-600 md:text-[1.75rem]">{product.name}</span>
                    <span className="eyebrow order-3 text-clay-700 md:order-none">
                      {product.available} of {Math.max(product.editionSize, product.available)} remaining
                    </span>
                    <span className="text-[0.9375rem]">{formatMoney(product.price)}</span>
                    <ArrowIcon className="hidden translate-y-1 transition-transform group-hover:translate-x-1 md:block" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── Brand story ── */}
      <section aria-labelledby="story" className="container-page grid items-center gap-12 py-20 md:py-28 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-6 lg:col-start-1">
          <p className="eyebrow text-stone">Kumissa, Accra</p>
          <h2 id="story" className="display mt-5 text-[clamp(2.25rem,4.4vw,4rem)]">
            Fewer pieces, <em className="text-indigo-600">made properly.</em>
          </h2>
          <div className="mt-6 max-w-lg space-y-4 text-[1.0625rem] leading-relaxed text-ink/80">
            <p>
              Kumissa is a womenswear label from Ghana. We design in Accra and work in small runs, giving each piece the time that tailoring,
              finishing and fit deserve.
            </p>
            <p>
              Working this way is slower and it means saying “sold out” more often. We think that is a fair exchange for clothes you will
              keep, made without a warehouse of leftovers behind them.
            </p>
          </div>
          <Link href="/about" className="eyebrow link mt-8 inline-block">
            About Kumissa
          </Link>
        </div>
        <div className="lg:col-span-5 lg:col-start-8">
          <div className="relative aspect-[4/5] overflow-hidden bg-indigo-800">
            <EditorialMedia
              slot="home-story"
              sizes="(min-width: 1024px) 40vw, 100vw"
              fallback={<Plate style="coat" colour="#d4bf9e" backdrop="indigo" className="absolute inset-0 h-full w-full" title="Illustrated coat; photography to follow" />}
            />
          </div>
        </div>
      </section>
    </>
  );
}
