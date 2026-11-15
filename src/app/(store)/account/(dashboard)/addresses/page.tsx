import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { deleteAddressAction, setDefaultAddressAction } from "@/app/actions/account";
import { AddressForm } from "@/components/account-forms";
import { db } from "@/db";
import { addresses } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { COUNTRIES, countryName } from "@/lib/countries";

export default async function AddressesPage({ searchParams }: { searchParams: Promise<{ edit?: string; new?: string }> }) {
  const user = await requireUser("/account/addresses");
  const params = await searchParams;
  const rows = await db.select().from(addresses).where(eq(addresses.userId, user.id)).orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
  const editing = params.edit ? rows.find((a) => a.id === params.edit) : undefined;
  const countries = COUNTRIES.map(({ code, name }) => ({ code, name }));

  if (editing || params.new) {
    return (
      <section aria-labelledby="address-form-title" className="max-w-2xl">
        <h2 id="address-form-title" className="mb-6 font-display text-3xl">
          {editing ? "Edit address" : "New address"}
        </h2>
        <AddressForm address={editing ?? { fullName: user.name, phone: user.phone ?? "" }} countries={countries} cancelHref="/account/addresses" />
      </section>
    );
  }

  return (
    <section aria-labelledby="addresses-title">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 id="addresses-title" className="font-display text-3xl">
          Delivery addresses
        </h2>
        <Link href="/account/addresses?new=1" className="btn btn-outline btn-sm">
          Add address
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="border-y border-line py-10 text-ink/75">You have not saved an address yet. Add one to check out faster.</p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2">
          {rows.map((a) => (
            <li key={a.id} className="flex flex-col border border-line bg-paper p-6">
              {a.isDefault && <p className="eyebrow mb-3 text-clay-700">Default</p>}
              <address className="not-italic leading-relaxed">
                {a.fullName}
                <br />
                {a.line1}
                {a.line2 && `, ${a.line2}`}
                <br />
                {[a.city, a.region, a.postalCode].filter(Boolean).join(", ")}
                <br />
                {countryName(a.country)}
                <br />
                <span className="text-stone">{a.phone}</span>
              </address>
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4">
                <Link href={`/account/addresses?edit=${a.id}`} className="eyebrow link-quiet py-2">
                  Edit
                </Link>
                {!a.isDefault && (
                  <form action={setDefaultAddressAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <button type="submit" className="eyebrow link-quiet py-2">
                      Make default
                    </button>
                  </form>
                )}
                <form action={deleteAddressAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <button type="submit" className="eyebrow link-quiet py-2 text-stone hover:text-clay-700">
                    Delete<span className="sr-only"> address at {a.line1}</span>
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
