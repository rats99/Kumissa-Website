import Link from "next/link";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { STATUS_LABELS, type getOrdersForUser } from "@/lib/orders";

type Orders = Awaited<ReturnType<typeof getOrdersForUser>>;

export function OrderList({ orders }: { orders: Orders }) {
  if (orders.length === 0) {
    return (
      <div className="border-y border-line py-12">
        <p className="font-display text-2xl">No orders yet.</p>
        <p className="mt-2 text-ink/75">When you place an order it will appear here.</p>
        <Link href="/shop" className="btn btn-outline mt-6">
          Shop the collection
        </Link>
      </div>
    );
  }
  return (
    <ul className="border-t border-line">
      {orders.map((order) => (
        <li key={order.id} className="border-b border-line">
          <Link href={`/account/orders/${order.number}`} className="group grid grid-cols-2 gap-x-6 gap-y-2 py-5 md:grid-cols-[1fr_1fr_1.6fr_auto] md:items-baseline">
            <span className="font-display text-xl group-hover:text-clay-600">{order.number}</span>
            <span className="text-right text-sm text-stone md:text-left">{formatDate(order.createdAt)}</span>
            <span className="col-span-2 truncate text-sm md:col-span-1">
              {order.items.map((i) => `${i.productName}${i.quantity > 1 ? ` × ${i.quantity}` : ""}`).join(", ")}
            </span>
            <span className="col-span-2 flex items-baseline justify-between gap-6 md:col-span-1 md:justify-end">
              <span className="eyebrow text-clay-700">{STATUS_LABELS[order.status]}</span>
              <span>{formatMoney(order.total)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
