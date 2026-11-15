import { desc, sql } from "drizzle-orm";
import { updateRequestStatusAction } from "@/app/actions/admin";
import { PageHeader, Table } from "@/components/admin-ui";
import { db } from "@/db";
import { contactMessages, designRequests } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Requests" };

export default async function AdminRequestsPage() {
  await requireAdmin();
  const [requests, demand, messages] = await Promise.all([
    db.select().from(designRequests).orderBy(desc(designRequests.createdAt)).limit(200),
    db
      .select({ productName: designRequests.productName, count: sql<number>`COUNT(*)` })
      .from(designRequests)
      .groupBy(designRequests.productName)
      .orderBy(desc(sql`COUNT(*)`))
      .limit(8),
    db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(50),
  ]);

  return (
    <>
      <PageHeader
        title="Requests"
        description="Customers who asked for a sold-out design in another fabric. Use this to see which designs are worth revisiting when the right cloth turns up."
      />
      {demand.length > 0 && (
        <section className="mb-8" aria-labelledby="demand-title">
          <h2 id="demand-title" className="eyebrow mb-3 text-stone">
            Most requested designs
          </h2>
          <ul className="flex flex-wrap gap-2">
            {demand.map((d) => (
              <li key={d.productName} className="border border-line bg-bone/40 px-3 py-2 text-[0.9375rem]">
                {d.productName} <span className="ml-1 text-clay-700">× {d.count}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Table head={["Design", "Customer", "Message", "Received", "Status"]} empty={requests.length === 0}>
        {requests.map((r) => (
          <tr key={r.id} className="align-top">
            <td className="px-4 py-3 font-medium">{r.productName}</td>
            <td className="px-4 py-3">
              {r.name}
              <a href={`mailto:${r.email}?subject=${encodeURIComponent(`Your request: ${r.productName}`)}`} className="block text-sm underline underline-offset-4">
                {r.email}
              </a>
            </td>
            <td className="max-w-sm whitespace-pre-wrap px-4 py-3 text-sm">{r.message || <span className="text-stone">—</span>}</td>
            <td className="whitespace-nowrap px-4 py-3 text-sm text-stone">{formatDateTime(r.createdAt)}</td>
            <td className="px-4 py-3">
              <form action={updateRequestStatusAction} className="flex items-center gap-2">
                <input type="hidden" name="id" value={r.id} />
                <select name="status" defaultValue={r.status} aria-label={`Status of request from ${r.name}`} className="h-10 border border-line bg-paper px-2 text-sm">
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="closed">Closed</option>
                </select>
                <button type="submit" className="eyebrow h-10 border border-line px-3 hover:border-ink">
                  Set
                </button>
              </form>
            </td>
          </tr>
        ))}
      </Table>

      <h2 className="mb-3 mt-12 font-display text-2xl">Contact messages</h2>
      <Table head={["From", "Subject", "Message", "Received"]} empty={messages.length === 0}>
        {messages.map((m) => (
          <tr key={m.id} className="align-top">
            <td className="px-4 py-3">
              {m.name}
              <a href={`mailto:${m.email}`} className="block text-sm underline underline-offset-4">
                {m.email}
              </a>
            </td>
            <td className="px-4 py-3">{m.subject || "—"}</td>
            <td className="max-w-md whitespace-pre-wrap px-4 py-3 text-sm">{m.message}</td>
            <td className="whitespace-nowrap px-4 py-3 text-sm text-stone">{formatDateTime(m.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
