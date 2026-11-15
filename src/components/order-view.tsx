import Image from "next/image";
import Link from "next/link";
import { countryName } from "@/lib/countries";
import { formatDateTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import type { getOrderByNumber } from "@/lib/orders";

type Order = NonNullable<Awaited<ReturnType<typeof getOrderByNumber>>>;

/** Items, totals and delivery details of an order — shared by confirmation and account pages. */
export function OrderView({ order }: { order: Order }) {
  const pickup = !order.line1;
  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <section aria-label="Items" className="lg:col-span-7">
        <ul className="border-t border-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex gap-5 border-b border-line py-5">
              {item.imageUrl && (
                <div className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden bg-sand">
                  <Image src={item.imageUrl} alt="" fill sizes="80px" className="object-cover" />
                </div>
              )}
              <div className="flex flex-1 justify-between gap-4">
                <div>
                  <p className="font-display text-xl leading-tight">
                    <Link href={`/products/${item.productSlug}`} className="link-quiet">
                      {item.productName}
                    </Link>
                  </p>
                  <p className="mt-1 text-sm text-stone">
                    {item.colour} · Size {item.size} · Qty {item.quantity}
                  </p>
                  <p className="eyebrow mt-2 text-stone">Ref. {item.sku}</p>
                </div>
                <p className="shrink-0">{formatMoney(item.unitPrice * item.quantity)}</p>
              </div>
            </li>
          ))}
        </ul>
        <dl className="mt-5 space-y-2 text-[0.9375rem]">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatMoney(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Shipping — {order.shippingName}</dt>
            <dd>{order.shippingAmount ? formatMoney(order.shippingAmount) : "Free"}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-line pt-3">
            <dt className="eyebrow">Total</dt>
            <dd className="font-display text-2xl">{formatMoney(order.total)}</dd>
          </div>
        </dl>
      </section>

      <section aria-label="Order details" className="space-y-7 text-[0.9375rem] lg:col-span-5">
        <div>
          <h2 className="eyebrow text-stone">{pickup ? "Collection" : "Delivering to"}</h2>
          <address className="mt-2 not-italic leading-relaxed">
            {order.fullName}
            <br />
            {pickup ? (
              "Studio pickup, Accra — we will contact you to arrange a time."
            ) : (
              <>
                {order.line1}
                {order.line2 && <>, {order.line2}</>}
                <br />
                {[order.city, order.region, order.postalCode].filter(Boolean).join(", ")}
                <br />
                {countryName(order.country)}
              </>
            )}
          </address>
        </div>
        <div>
          <h2 className="eyebrow text-stone">Contact</h2>
          <p className="mt-2 leading-relaxed">
            {order.email}
            <br />
            {order.phone}
          </p>
        </div>
        <div>
          <h2 className="eyebrow text-stone">Payment</h2>
          <p className="mt-2 leading-relaxed">
            {order.paymentStatus === "paid"
              ? `Paid${order.paymentChannel ? ` by ${order.paymentChannel.replace("_", " ")}` : ""} via Paystack`
              : order.paymentStatus === "refunded"
                ? "Refunded"
                : order.paymentStatus === "failed"
                  ? "Payment unsuccessful"
                  : "Awaiting payment"}
            {order.paidAt && (
              <>
                <br />
                {formatDateTime(order.paidAt)}
              </>
            )}
          </p>
        </div>
        {order.trackingNumber && (
          <div>
            <h2 className="eyebrow text-stone">Tracking</h2>
            <p className="mt-2">{order.trackingNumber}</p>
          </div>
        )}
        {order.note && (
          <div>
            <h2 className="eyebrow text-stone">Your note</h2>
            <p className="mt-2 whitespace-pre-wrap">{order.note}</p>
          </div>
        )}
      </section>
    </div>
  );
}
