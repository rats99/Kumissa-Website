import { desc, eq, inArray, sql } from "drizzle-orm";
import Link from "next/link";
import { PageHeader, StatusBadge, Table } from "@/components/admin-ui";
import { db } from "@/db";
import { newsletterSubscribers, orders, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";

export const metadata = { title: "Customers" };

const PAID = ["paid", "processing", "shipped", "delivered"] as const;

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  await requireAdmin();
  const { email } = await searchParams;

  if (email) {
    const [history, [account]] = await Promise.all([
      db.select().from(orders).where(sql`${orders.email} = ${email} AND ${orders.paymentStatus} != 'unpaid'`).orderBy(desc(orders.createdAt)),
      db.select({ name: users.name, phone: users.phone, createdAt: users.createdAt }).from(users).where(eq(users.email, email)),
    ]);
    const latest = history[0];
    return (
      <>
        <Link href="/admin/customers" className="eyebrow link-quiet mb-4 inline-block text-stone hover:text-ink">
          ← Customers
        </Link>
        <PageHeader title={latest?.fullName ?? account?.name ?? email} description={account ? `Account created ${formatDate(account.createdAt)}` : "Guest customer — no account"} />
        <div className="mb-8 grid gap-8 sm:grid-cols-3">
          <section>
            <h2 className="eyebrow text-stone">Contact</h2>
            <p className="mt-2 leading-relaxed">
              <a href={`mailto:${email}`} className="underline underline-offset-4">
                {email}
              </a>
              <br />
              {latest?.phone ?? account?.phone ?? "—"}
            </p>
          </section>
          <section>
            <h2 className="eyebrow text-stone">Most recent address</h2>
            <p className="mt-2 leading-relaxed">
              {latest?.line1 ? (
                <>
                  {latest.line1}
                  <br />
                  {[latest.city, latest.region, countryName(latest.country)].filter(Boolean).join(", ")}
                </>
              ) : (
                "—"
              )}
            </p>
          </section>
          <section>
            <h2 className="eyebrow text-stone">Lifetime</h2>
            <p className="mt-2 leading-relaxed">
              {history.filter((o) => (PAID as readonly string[]).includes(o.status)).length} orders
              <br />
              {formatMoney(history.filter((o) => (PAID as readonly string[]).includes(o.status)).reduce((sum, o) => sum + o.total, 0))}
            </p>
          </section>
        </div>
        <Table head={["Order", "Date", "Total", "Status"]} empty={history.length === 0}>
          {history.map((order) => (
            <tr key={order.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/orders/${order.id}`} className="font-medium underline-offset-4 hover:underline">
                  {order.number}
                </Link>
              </td>
              <td className="px-4 py-3 text-sm text-stone">{formatDate(order.createdAt)}</td>
              <td className="px-4 py-3">{formatMoney(order.total)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={order.status} />
              </td>
            </tr>
          ))}
        </Table>
      </>
    );
  }

  const [buyers, accounts, [subscribers]] = await Promise.all([
    db
      .select({
        email: orders.email,
        name: sql<string>`MAX(${orders.fullName})`,
        country: sql<string>`MAX(${orders.country})`,
        orderCount: sql<number>`COUNT(*)`,
        spent: sql<number>`SUM(${orders.total})`,
        lastOrder: sql<number>`MAX(${orders.createdAt})`,
      })
      .from(orders)
      .where(inArray(orders.status, [...PAID]))
      .groupBy(orders.email)
      .orderBy(desc(sql`MAX(${orders.createdAt})`)),
    db.select({ email: users.email, name: users.name, createdAt: users.createdAt }).from(users).where(eq(users.role, "customer")).orderBy(desc(users.createdAt)),
    db.select({ count: sql<number>`COUNT(*)` }).from(newsletterSubscribers),
  ]);
  const accountEmails = new Set(accounts.map((a) => a.email));
  const buyerEmails = new Set(buyers.map((b) => b.email));
  const accountsWithoutOrders = accounts.filter((a) => !buyerEmails.has(a.email));

  return (
    <>
      <PageHeader
        title="Customers"
        description={`Everyone who has ordered, plus registered accounts. Payment details are held by Paystack and are never stored here. Newsletter subscribers: ${subscribers.count}.`}
      />
      <Table head={["Customer", "Country", "Orders", "Total spent", "Last order", "Account"]} empty={buyers.length === 0 && accountsWithoutOrders.length === 0}>
        {buyers.map((c) => (
          <tr key={c.email}>
            <td className="px-4 py-3">
              <Link href={`/admin/customers?email=${encodeURIComponent(c.email)}`} className="font-medium underline-offset-4 hover:underline">
                {c.name}
              </Link>
              <span className="block text-sm text-stone">{c.email}</span>
            </td>
            <td className="px-4 py-3">{countryName(c.country)}</td>
            <td className="px-4 py-3">{c.orderCount}</td>
            <td className="px-4 py-3">{formatMoney(c.spent)}</td>
            <td className="px-4 py-3 text-sm text-stone">{formatDate(c.lastOrder)}</td>
            <td className="px-4 py-3 text-sm">{accountEmails.has(c.email) ? "Registered" : "Guest"}</td>
          </tr>
        ))}
        {accountsWithoutOrders.map((a) => (
          <tr key={a.email}>
            <td className="px-4 py-3">
              <Link href={`/admin/customers?email=${encodeURIComponent(a.email)}`} className="font-medium underline-offset-4 hover:underline">
                {a.name}
              </Link>
              <span className="block text-sm text-stone">{a.email}</span>
            </td>
            <td className="px-4 py-3 text-stone">—</td>
            <td className="px-4 py-3">0</td>
            <td className="px-4 py-3 text-stone">—</td>
            <td className="px-4 py-3 text-sm text-stone">—</td>
            <td className="px-4 py-3 text-sm">Registered {formatDate(a.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
