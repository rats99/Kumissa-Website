import type { Metadata } from "next";
import Link from "next/link";
import { CartLineControls } from "@/components/cart-line-controls";
import { CartSummary } from "@/components/cart-summary";
import { ProductMedia } from "@/components/product-media";
import { getCart } from "@/lib/cart";
import { COUNTRIES } from "@/lib/countries";
import { getOwner } from "@/lib/guest";
import { formatMoney } from "@/lib/money";
import { getActiveShippingMethods } from "@/lib/shipping";

export const metadata: Metadata = { title: "Shopping bag", robots: { index: false } };

export default async function CartPage() {
  const [cart, methods] = await Promise.all([getCart(await getOwner()), getActiveShippingMethods()]);

  if (cart.lines.length === 0) {
    return (
      <div className="container-page py-28 text-center md:py-40">
        <p className="eyebrow text-stone">Shopping bag</p>
        <h1 className="display mt-5 text-5xl md:text-6xl">Your bag is empty.</h1>
        <p className="mx-auto mt-5 max-w-md text-ink/75">Editions are small — when you find a piece you love, it is worth not waiting too long.</p>
        <Link href="/shop" className="btn btn-primary mt-9">
          Continue shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="container-page pb-24 pt-10 md:pt-16">
      <h1 className="display text-5xl md:text-6xl">Shopping bag</h1>
      <p className="eyebrow mt-4 text-stone">
        {cart.count} {cart.count === 1 ? "piece" : "pieces"}
      </p>

      {cart.hasIssues && (
        <p role="alert" className="mt-8 border-l-2 border-clay-600 bg-clay-50 py-3 pl-4 pr-4 text-[0.9375rem] text-clay-700">
          Availability has changed for something in your bag. Please review the highlighted pieces before checking out.
        </p>
      )}

      <div className="mt-10 grid gap-12 lg:grid-cols-12 lg:gap-16">
        <ul className="border-t border-line lg:col-span-7">
          {cart.lines.map((line) => {
            const max = Math.max(line.quantity, line.available);
            return (
              <li key={line.id} className="flex gap-5 border-b border-line py-6 md:gap-7">
                <Link href={`/products/${line.product.slug}`} className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden bg-sand md:w-32" aria-hidden tabIndex={-1}>
                  <ProductMedia product={line.product} sizes="128px" colourHex={line.product.colours.find((c) => c.name === line.colour)?.hex} />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-4">
                    <h2 className="font-display text-xl leading-tight md:text-2xl">
                      <Link href={`/products/${line.product.slug}`} className="link-quiet">
                        {line.product.name}
                      </Link>
                    </h2>
                    <p className="shrink-0">{formatMoney(line.lineTotal)}</p>
                  </div>
                  <p className="mt-1.5 text-sm text-stone">
                    {line.colour} · Size {line.size}
                    {line.quantity > 1 && <> · {formatMoney(line.product.price)} each</>}
                  </p>
                  {line.issue === "sold_out" ? (
                    <p className="eyebrow mt-2 text-clay-700">Size {line.size} sold out — please remove</p>
                  ) : line.issue === "reduced" ? (
                    <p className="eyebrow mt-2 text-clay-700">Only {line.available} now available — please reduce</p>
                  ) : (
                    line.available <= 3 && <p className="eyebrow mt-2 text-clay-700">{line.available === 1 ? `Last one in size ${line.size}` : `Only ${line.available} left in size ${line.size}`}</p>
                  )}
                  <div className="mt-auto pt-4">
                    <CartLineControls itemId={line.id} quantity={line.quantity} max={max} name={line.product.name} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-36">
            <CartSummary
              subtotal={cart.subtotal}
              methods={methods.map(({ code, name, zone, price, eta }) => ({ code, name, zone, price, eta }))}
              countries={COUNTRIES}
              blocked={cart.hasIssues}
            />
            <p className="mt-4 text-[0.8125rem] leading-relaxed text-stone">
              Pieces in your bag are not reserved. They are held for you once you continue to payment.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
