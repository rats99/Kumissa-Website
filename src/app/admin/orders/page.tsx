import { desc, eq, inArray, like, or, sql, type SQL } from "drizzle-orm";
import Link from "next/link";
import { PageHeader, StatusBadge, Table, Tabs } from "@/components/admin-ui";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { formatDateTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { cancelAbandonedOrders } from "@/lib/orders";

export const metadata = { title: "Orders" };

const FILTERS: Record<string, { label: string; where?: SQL }> = {
  "": { label: "Paid orders", where: sql`${orders.paymentStatus} != 'unpaid'` },
  open: { label: "To fulfil", where: inArray(orders.status, ["paid", "processing"]) },
  shipped: { label: "Shipped", where: inArray(orders.status, ["shipped", "delivered"]) },
  attention: { label: "Needs attention", where: eq(orders.needsAttention, true) },
  closed: { label: "Cancelled / refunded", where: inArray(orders.status, ["cancelled", "refunded"]) },
  pending: { label: "Awaiting payment", where: eq(orders.status, "pending_payment") },
  all: { label: "Everything" },
};

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string }> }) {
  await requireAdmin();
  await cancelAbandonedOrders();
  const { filter = "", q = "" } = await searchParams;
  const active = FILTERS[filter] ?? FILTERS[""];
  const term = q.trim().replace(/[%_]/g, "");
  const search = term ? or(like(orders.number, `%${term}%`), like(orders.email, `%${term}%`), like(orders.fullName, `%${term}%`)) : undefined;
  const rows = await db
    .select()
    .from(orders)
    .where(sql.join([active.where, search].filter((c): c is SQL => !!c).concat(sql`1 = 1`), sql` AND `))
    .orderBy(desc(orders.createdAt))
    .limit(200);

  return (
    <>
      <PageHeader title="Orders" description="Orders appear here once Paystack confirms payment. Open an order to update its fulfilment status." />
      <form className="mb-5 flex max-w-md gap-2" role="search">
        {filter && <input type="hidden" name="filter" value={filter} />}
        <label htmlFor="order-search" className="sr-only">
          Search orders
        </label>
        <input id="order-search" type="search" name="q" defaultValue={q} placeholder="Order number, name or email" className="field !min-h-11" />
        <button type="submit" className="btn btn-outline btn-sm !min-h-11">
          Search
        </button>
      </form>
      <Tabs base="/admin/orders" current={filter in FILTERS ? filter : ""} tabs={Object.entries(FILTERS).map(([key, f]) => ({ key, label: f.label }))} />
      <Table head={["Order", "Date", "Customer", "Destination", "Total", "Payment", "Status"]} empty={rows.length === 0}>
        {rows.map((order) => (
          <tr key={order.id}>
            <td className="px-4 py-3">
              <Link href={`/admin/orders/${order.id}`} className="font-medium underline-offset-4 hover:underline">
                {order.number}
              </Link>
              {order.needsAttention && <span className="eyebrow ml-2 bg-clay-600 px-1.5 py-0.5 text-paper">Check</span>}
            </td>
            <td className="whitespace-nowrap px-4 py-3 text-sm text-stone">{formatDateTime(order.createdAt)}</td>
            <td className="px-4 py-3">
              {order.fullName}
              <span className="block text-sm text-stone">{order.email}</span>
            </td>
            <td className="px-4 py-3 text-sm">
              {order.line1 ? [order.city, countryName(order.country)].filter(Boolean).join(", ") : "Studio pickup"}
              <span className="block text-stone">{order.shippingName}</span>
            </td>
            <td className="whitespace-nowrap px-4 py-3">{formatMoney(order.total)}</td>
            <td className="px-4 py-3 text-sm capitalize">{order.paymentStatus}</td>
            <td className="px-4 py-3">
              <StatusBadge status={order.status} />
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
