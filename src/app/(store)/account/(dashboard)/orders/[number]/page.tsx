import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/order-view";
import { requireUser } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format";
import { getOrderByNumber, STATUS_LABELS } from "@/lib/orders";

export default async function AccountOrderPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const user = await requireUser(`/account/orders/${number}`);
  const order = await getOrderByNumber(number.toUpperCase());
  // Customers can only open their own orders.
  if (!order || order.userId !== user.id) notFound();
  return (
    <section aria-labelledby="order-title">
      <Link href="/account/orders" className="eyebrow link-quiet text-stone hover:text-ink">
        ← All orders
      </Link>
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h2 id="order-title" className="font-display text-3xl">
          Order {order.number}
        </h2>
        <p className="eyebrow text-clay-700">{STATUS_LABELS[order.status]}</p>
      </div>
      <p className="mt-1 text-sm text-stone">Placed {formatDate(order.createdAt)}</p>
      <div className="mt-8">
        <OrderView order={order} />
      </div>
      <h3 className="eyebrow mt-12 text-stone">History</h3>
      <ol className="mt-3 border-t border-line">
        {order.events
          .filter((e) => !["created"].includes(e.type))
          .map((event) => (
            <li key={event.id} className="flex flex-wrap justify-between gap-x-6 border-b border-line py-3 text-sm">
              <span>{event.type in STATUS_LABELS ? STATUS_LABELS[event.type as keyof typeof STATUS_LABELS] : "Update"}</span>
              <span className="text-stone">{formatDateTime(event.createdAt)}</span>
            </li>
          ))}
      </ol>
    </section>
  );
}
