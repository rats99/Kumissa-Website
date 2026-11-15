import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { OrderList } from "@/components/order-list";
import { db } from "@/db";
import { addresses } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { getOrdersForUser } from "@/lib/orders";

export default async function AccountPage() {
  const user = await requireUser();
  const [orders, [address]] = await Promise.all([
    getOrdersForUser(user.id),
    db.select().from(addresses).where(and(eq(addresses.userId, user.id), eq(addresses.isDefault, true))).limit(1),
  ]);
  return (
    <div className="space-y-14">
      <section aria-labelledby="recent-orders">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 id="recent-orders" className="font-display text-3xl">
            Recent orders
          </h2>
          {orders.length > 3 && (
            <Link href="/account/orders" className="eyebrow link">
              View all
            </Link>
          )}
        </div>
        <OrderList orders={orders.slice(0, 3)} />
      </section>
      <div className="grid gap-10 sm:grid-cols-2">
        <section>
          <h2 className="font-display text-2xl">Your details</h2>
          <p className="mt-3 leading-relaxed text-ink/80">
            {user.name}
            <br />
            {user.email}
            {user.phone && (
              <>
                <br />
                {user.phone}
              </>
            )}
          </p>
          <Link href="/account/details" className="eyebrow link mt-4 inline-block">
            Edit details
          </Link>
        </section>
        <section>
          <h2 className="font-display text-2xl">Default address</h2>
          {address ? (
            <address className="mt-3 not-italic leading-relaxed text-ink/80">
              {address.fullName}
              <br />
              {address.line1}
              {address.line2 && `, ${address.line2}`}
              <br />
              {[address.city, address.region, address.postalCode].filter(Boolean).join(", ")}
              <br />
              {countryName(address.country)}
            </address>
          ) : (
            <p className="mt-3 text-ink/80">You have not saved an address yet.</p>
          )}
          <Link href="/account/addresses" className="eyebrow link mt-4 inline-block">
            Manage addresses
          </Link>
        </section>
      </div>
    </div>
  );
}
