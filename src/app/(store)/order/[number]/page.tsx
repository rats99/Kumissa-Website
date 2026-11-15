import { timingSafeEqual } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { OrderView } from "@/components/order-view";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getOrderByNumber, STATUS_LABELS } from "@/lib/orders";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ number: string }>; searchParams: Promise<{ token?: string }> };

const tokenMatches = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export default async function OrderPage({ params, searchParams }: Props) {
  const [{ number }, { token }, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const order = await getOrderByNumber(number.toUpperCase());
  // Guests need the unguessable token from their confirmation link; signed-in
  // customers can see their own orders; admins can see all.
  const allowed =
    order && ((token && tokenMatches(token, order.accessToken)) || (user && (user.role === "admin" || user.id === order.userId)));
  if (!order || !allowed) notFound();

  const paid = order.paymentStatus === "paid" || order.paymentStatus === "refunded";
  const confirming = order.paymentStatus === "unpaid" && order.status === "pending_payment";
  const firstName = order.fullName.split(" ")[0];

  return (
    <div className="container-page pb-24 pt-12 md:pt-20">
      <header className="max-w-3xl">
        {paid ? (
          <>
            <p className="eyebrow text-clay-700">Order {order.status === "paid" ? "confirmed" : STATUS_LABELS[order.status].toLowerCase()}</p>
            <h1 className="display mt-5 text-5xl md:text-7xl">
              Thank you, <em>{firstName}.</em>
            </h1>
            {order.needsAttention ? (
              <p className="mt-6 border-l-2 border-clay-600 pl-4 text-[1.0625rem] leading-relaxed text-ink/85">
                We have received your payment. While you were paying, the last of this edition was taken, so we need to confirm availability
                before we can dispatch. We will email you within one working day — and refund you in full if we cannot fulfil your order.
              </p>
            ) : (
              <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink/80">
                Your payment has been received and your pieces are now yours. A confirmation has been sent to <strong className="font-medium">{order.email}</strong>.
                We will write again as soon as your order is on its way.
              </p>
            )}
          </>
        ) : confirming ? (
          <>
            <AutoRefresh />
            <p className="eyebrow text-clay-700">One moment</p>
            <h1 className="display mt-5 text-5xl md:text-6xl">We are confirming your payment.</h1>
            <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink/80" role="status">
              This usually takes a few seconds and this page will update by itself. If you completed payment, there is no need to pay again — we
              will email your confirmation to {order.email}.
            </p>
          </>
        ) : (
          <>
            <p className="eyebrow text-clay-700">{order.paymentStatus === "failed" ? "Payment unsuccessful" : STATUS_LABELS[order.status]}</p>
            <h1 className="display mt-5 text-5xl md:text-6xl">This order was not completed.</h1>
            <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink/80">
              No payment was taken for this order. Your bag is still saved if you would like to try again.
            </p>
            <Link href="/cart" className="btn btn-primary mt-8">
              Return to bag
            </Link>
          </>
        )}
        <dl className="mt-10 flex flex-wrap gap-x-12 gap-y-4 border-y border-line py-5">
          <div>
            <dt className="eyebrow text-stone">Order number</dt>
            <dd className="mt-1 font-display text-2xl" data-testid="order-number">
              {order.number}
            </dd>
          </div>
          <div>
            <dt className="eyebrow text-stone">Date</dt>
            <dd className="mt-1 font-display text-2xl">{formatDate(order.createdAt)}</dd>
          </div>
          <div>
            <dt className="eyebrow text-stone">Status</dt>
            <dd className="mt-1 font-display text-2xl" data-testid="order-status">
              {STATUS_LABELS[order.status]}
            </dd>
          </div>
        </dl>
      </header>

      <div className="mt-12">
        <OrderView order={order} />
      </div>

      <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-line pt-8">
        <Link href="/shop" className="btn btn-outline">
          Continue shopping
        </Link>
        <p className="text-sm text-stone">
          Questions about your order? Write to{" "}
          <a href={`mailto:${SITE.email}?subject=Order ${order.number}`} className="text-ink underline underline-offset-4">
            {SITE.email}
          </a>
          .
        </p>
      </div>
    </div>
  );
}
