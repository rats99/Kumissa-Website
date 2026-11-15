import { desc, eq, gte, inArray, sql } from "drizzle-orm";
import Link from "next/link";
import { PageHeader, StatusBadge, Table } from "@/components/admin-ui";
import { db } from "@/db";
import { designRequests, orders } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { cancelAbandonedOrders } from "@/lib/orders";
import { listProducts } from "@/lib/products";

export default async function AdminDashboard() {
  await requireAdmin();
  await cancelAbandonedOrders();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const paidStatuses = ["paid", "processing", "shipped", "delivered"] as const;

  const [[month], [toFulfil], [attention], [requests], recent, products] = await Promise.all([
    db
      .select({ revenue: sql<number>`COALESCE(SUM(${orders.total}), 0)`, count: sql<number>`COUNT(*)` })
      .from(orders)
      .where(sql`${inArray(orders.status, [...paidStatuses])} AND ${gte(orders.paidAt, monthStart)}`),
    db.select({ count: sql<number>`COUNT(*)` }).from(orders).where(inArray(orders.status, ["paid", "processing"])),
    db.select({ count: sql<number>`COUNT(*)` }).from(orders).where(eq(orders.needsAttention, true)),
    db.select({ count: sql<number>`COUNT(*)` }).from(designRequests).where(eq(designRequests.status, "new")),
    db.select().from(orders).where(sql`${orders.paymentStatus} != 'unpaid'`).orderBy(desc(orders.createdAt)).limit(6),
    listProducts({ includeInactive: true, sort: "name" }),
  ]);
  const soldOut = products.filter((p) => p.isActive && p.stock <= 0);
  const low = products.filter((p) => p.isActive && p.stock > 0 && p.stock <= 3);

  const stats = [
    { label: "Revenue this month", value: formatMoney(month.revenue), href: "/admin/orders" },
    { label: "Orders this month", value: String(month.count), href: "/admin/orders" },
    { label: "To fulfil", value: String(toFulfil.count), href: "/admin/orders?filter=open" },
    { label: "New design requests", value: String(requests.count), href: "/admin/requests" },
  ];

  return (
    <>
      <PageHeader title="Overview" />
      {attention.count > 0 && (
        <p role="alert" className="mb-6 border-l-2 border-clay-600 bg-clay-50 px-4 py-3 text-[0.9375rem] text-clay-700">
          {attention.count} {attention.count === 1 ? "order needs" : "orders need"} your attention.{" "}
          <Link href="/admin/orders?filter=attention" className="underline underline-offset-4">
            Review
          </Link>
        </p>
      )}
      <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map((stat) => (
          <li key={stat.label}>
            <Link href={stat.href} className="block border border-line bg-bone/40 p-5 hover:border-ink">
              <p className="eyebrow text-stone">{stat.label}</p>
              <p className="mt-3 font-display text-3xl font-light md:text-4xl">{stat.value}</p>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-10 grid gap-10 xl:grid-cols-2">
        <section aria-labelledby="inv-title">
          <h2 id="inv-title" className="mb-4 font-display text-2xl">
            Inventory watch
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { title: "Low stock", items: low, empty: "Nothing is running low." },
              { title: "Sold out", items: soldOut, empty: "Nothing is sold out." },
            ].map((group) => (
              <div key={group.title} className="border border-line bg-bone/40 p-5">
                <h3 className="eyebrow text-clay-700">
                  {group.title} · {group.items.length}
                </h3>
                {group.items.length === 0 ? (
                  <p className="mt-3 text-sm text-stone">{group.empty}</p>
                ) : (
                  <ul className="mt-3 divide-y divide-line text-[0.9375rem]">
                    {group.items.map((p) => (
                      <li key={p.id}>
                        <Link href={`/admin/products/${p.id}`} className="flex justify-between gap-3 py-2 hover:text-clay-600">
                          <span className="truncate">{p.name}</span>
                          <span className="shrink-0 text-stone">
                            {p.stock} of {p.editionSize}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="recent-title">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 id="recent-title" className="font-display text-2xl">
              Recent orders
            </h2>
            <Link href="/admin/orders" className="eyebrow link">
              All orders
            </Link>
          </div>
          <Table head={["Order", "Customer", "Total", "Status"]} empty={recent.length === 0}>
            {recent.map((order) => (
              <tr key={order.id}>
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${order.id}`} className="font-medium underline-offset-4 hover:underline">
                    {order.number}
                  </Link>
                  <span className="block text-sm text-stone">{formatDateTime(order.createdAt)}</span>
                </td>
                <td className="px-4 py-3">{order.fullName}</td>
                <td className="px-4 py-3">{formatMoney(order.total)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={order.status} />
                </td>
              </tr>
            ))}
          </Table>
        </section>
      </div>
    </>
  );
}
