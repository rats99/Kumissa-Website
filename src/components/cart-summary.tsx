"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatMoney } from "@/lib/money";

type Method = { code: string; name: string; zone: string; price: number; eta: string };
type CountryOption = { code: string; name: string; zone: string };

/** Cart totals with a shipping estimate. The final figure is recalculated on the server at checkout. */
export function CartSummary({ subtotal, methods, countries, blocked }: { subtotal: number; methods: Method[]; countries: CountryOption[]; blocked: boolean }) {
  const [country, setCountry] = useState("GH");
  const options = useMemo(() => {
    const zone = countries.find((c) => c.code === country)?.zone;
    return methods.filter((m) => m.zone === zone || (zone === "ghana" && m.zone === "pickup"));
  }, [country, countries, methods]);
  const [code, setCode] = useState<string | null>(null);
  const selected = options.find((m) => m.code === code) ?? options.find((m) => m.zone !== "pickup") ?? options[0];

  return (
    <aside aria-labelledby="summary-title" className="bg-paper p-6 md:p-8">
      <h2 id="summary-title" className="font-display text-2xl">
        Summary
      </h2>
      <dl className="mt-6 space-y-3 text-[0.9375rem]">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatMoney(subtotal)}</dd>
        </div>
      </dl>

      <div className="mt-5 border-t border-line pt-5">
        <label htmlFor="estimate-country" className="field-label">
          Deliver to
        </label>
        <select id="estimate-country" className="field" value={country} onChange={(e) => { setCountry(e.target.value); setCode(null); }}>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <fieldset className="mt-4">
          <legend className="sr-only">Shipping method</legend>
          {options.map((m) => (
            <label key={m.code} className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm">
              <input type="radio" name="estimate-method" checked={selected?.code === m.code} onChange={() => setCode(m.code)} className="mt-1 h-4 w-4 shrink-0 accent-indigo-800" />
              <span className="flex-1">
                {m.name}
                <span className="block text-stone">{m.eta}</span>
              </span>
              <span>{m.price ? formatMoney(m.price) : "Free"}</span>
            </label>
          ))}
          {options.length === 0 && <p className="text-sm text-stone">We do not currently ship to this destination. Please contact us.</p>}
        </fieldset>
      </div>

      <dl className="mt-5 space-y-3 border-t border-line pt-5 text-[0.9375rem]">
        <div className="flex justify-between">
          <dt>Shipping</dt>
          <dd>{selected ? (selected.price ? formatMoney(selected.price) : "Free") : "—"}</dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-line pt-4">
          <dt className="eyebrow">Total</dt>
          <dd className="font-display text-2xl">{formatMoney(subtotal + (selected?.price ?? 0))}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[0.8125rem] text-stone">Prices are in Ghanaian cedi. International orders may incur import duties on delivery.</p>

      <div className="mt-6 grid gap-3">
        {blocked ? (
          <button type="button" disabled className="btn btn-primary">
            Update your bag to continue
          </button>
        ) : (
          <Link href={`/checkout?country=${country}${selected ? `&ship=${selected.code}` : ""}`} className="btn btn-primary">
            Proceed to checkout
          </Link>
        )}
        <Link href="/shop" className="btn btn-outline">
          Continue shopping
        </Link>
      </div>
    </aside>
  );
}
