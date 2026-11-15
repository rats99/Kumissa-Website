import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderStatusForm } from "@/components/admin-inline-forms";
import { PageHeader, StatusBadge } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { formatDateTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrderById, NEXT_STATUSES, STATUS_LABELS } from "@/lib/orders";

export const metadata = { title: "Order" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const order = await getOrderById((await params).id);
  if (!order) notFound();
  const pickup = !order.line1;

  return (
    <>
      <Link href="/admin/orders" className="eyebrow link-quiet mb-4 inline-block text-stone hover:text-ink">
        ← Orders
      </Link>
      <PageHeader title={`Order ${order.number}`} description={`Placed ${formatDateTime(order.createdAt)}`} action={<StatusBadge status={order.status} />} />

      {order.needsAttention && (
        <p role="alert" className="mb-6 border-l-2 border-clay-600 bg-clay-50 px-4 py-3 text-[0.9375rem] text-clay-700">
          This order needs attention — see the most recent entries in its history below. Stock was <strong>not</strong> deducted. Contact the
          customer, then mark the order as refunded or cancelled once resolved.
        </p>
      )}

      <div className="grid gap-10 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-10">
          <section aria-labelledby="items-title">
            <h2 id="items-title" className="eyebrow mb-3 text-stone">
              Items
            </h2>
            <div className="overflow-x-auto border border-line bg-bone/40">
              <table className="w-full min-w-[32rem] text-left text-[0.9375rem]">
                <thead>
                  <tr className="border-b border-line">
                    {["Product", "Size", "Colour", "Qty", "Price", "Total"].map((h) => (
                      <th key={h} scope="col" className="eyebrow px-4 py-3 font-medium text-stone">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        {item.productId ? (
                          <Link href={`/admin/products/${item.productId}`} className="font-medium underline-offset-4 hover:underline">
                            {item.productName}
                          </Link>
                        ) : (
                          <span className="font-medium">{item.productName}</span>
                        )}
                        <span className="block text-sm text-stone">{item.sku}</span>
                      </td>
                      <td className="px-4 py-3">{item.size}</td>
                      <td className="px-4 py-3">{item.colour}</td>
                      <td className="px-4 py-3">{item.quantity}</td>
                      <td className="px-4 py-3">{formatMoney(item.unitPrice)}</td>
                      <td className="px-4 py-3">{formatMoney(item.unitPrice * item.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-line text-right">
                  <tr>
                    <td colSpan={5} className="px-4 pt-3 text-stone">
                      Subtotal
                    </td>
                    <td className="px-4 pt-3 text-left">{formatMoney(order.subtotal)}</td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="px-4 py-1 text-stone">
                      {order.shippingName}
                    </td>
                    <td className="px-4 py-1 text-left">{order.shippingAmount ? formatMoney(order.shippingAmount) : "Free"}</td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="px-4 pb-3 font-medium">
                      Total
                    </td>
                    <td className="px-4 pb-3 text-left font-medium">{formatMoney(order.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <div className="grid gap-8 sm:grid-cols-3">
            <section>
              <h2 className="eyebrow text-stone">Customer</h2>
              <p className="mt-2 leading-relaxed">
                {order.fullName}
                <br />
                <a href={`mailto:${order.email}`} className="underline underline-offset-4">
                  {order.email}
                </a>
                <br />
                <a href={`tel:${order.phone.replace(/[^+\d]/g, "")}`}>{order.phone}</a>
                <br />
                <span className="text-sm text-stone">{order.userId ? "Has an account" : "Guest checkout"}</span>
              </p>
            </section>
            <section>
              <h2 className="eyebrow text-stone">{pickup ? "Collection" : "Deliver to"}</h2>
              <address className="mt-2 not-italic leading-relaxed">
                {pickup ? (
                  "Studio pickup — arrange a time with the customer."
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
              {order.trackingNumber && <p className="mt-2 text-sm">Tracking: {order.trackingNumber}</p>}
            </section>
            <section>
              <h2 className="eyebrow text-stone">Payment</h2>
              <p className="mt-2 leading-relaxed">
                <span className="capitalize">{order.paymentStatus}</span>
                {order.paymentChannel && ` · ${order.paymentChannel.replace("_", " ")}`}
                {order.paidAt && (
                  <>
                    <br />
                    {formatDateTime(order.paidAt)}
                  </>
                )}
                <br />
                <span className="break-all text-sm text-stone">Paystack ref. {order.paymentReference}</span>
              </p>
            </section>
          </div>

          {order.note && (
            <section>
              <h2 className="eyebrow text-stone">Customer note</h2>
              <p className="mt-2 whitespace-pre-wrap border-l-2 border-line pl-4">{order.note}</p>
            </section>
          )}

          <section aria-labelledby="history-title">
            <h2 id="history-title" className="eyebrow mb-3 text-stone">
              History
            </h2>
            <ol className="divide-y divide-line border-y border-line text-[0.9375rem]">
              {order.events.map((event) => (
                <li key={event.id} className="grid gap-x-6 py-3 sm:grid-cols-[10rem_1fr]">
                  <span className="text-sm text-stone">{formatDateTime(event.createdAt)}</span>
                  <span>{event.note ?? event.type}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside>
          <div className="border border-line bg-bone/50 p-5 xl:sticky xl:top-8">
            <h2 className="eyebrow mb-4 text-stone">Fulfilment</h2>
            <OrderStatusForm
              key={order.status}
              id={order.id}
              options={NEXT_STATUSES[order.status]}
              labels={STATUS_LABELS}
              trackingNumber={order.trackingNumber ?? ""}
              paid={order.paymentStatus === "paid"}
            />
          </div>
        </aside>
      </div>
    </>
  );
}
