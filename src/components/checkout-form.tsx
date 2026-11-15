"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import { startCheckoutAction } from "@/app/actions/checkout";
import { cx } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { Field } from "./form-bits";

type Method = { code: string; name: string; description: string; zone: string; price: number; eta: string };
type CountryOption = { code: string; name: string; zone: string };
type Address = { id: string; fullName: string; phone: string; line1: string; line2: string | null; city: string; region: string | null; postalCode: string | null; country: string; isDefault: boolean };
type Line = { id: string; name: string; meta: string; quantity: number; total: number };

export function CheckoutForm({
  methods,
  countries,
  ghanaRegions,
  lines,
  subtotal,
  defaults,
  addresses,
  signedIn,
  initialCountry,
  initialShipping,
}: {
  methods: Method[];
  countries: CountryOption[];
  ghanaRegions: string[];
  lines: Line[];
  subtotal: number;
  defaults: { email: string; fullName: string; phone: string };
  addresses: Address[];
  signedIn: boolean;
  initialCountry: string;
  initialShipping: string;
}) {
  const [state, action, pending] = useActionState(startCheckoutAction, null);
  const firstAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [addressId, setAddressId] = useState(firstAddress?.id ?? "new");
  const address = addresses.find((a) => a.id === addressId);
  const [country, setCountry] = useState(firstAddress?.country ?? initialCountry);
  const [shipping, setShipping] = useState(initialShipping);
  const [redirecting, setRedirecting] = useState(false);

  const options = useMemo(() => {
    const zone = countries.find((c) => c.code === country)?.zone;
    return methods.filter((m) => m.zone === zone || (zone === "ghana" && m.zone === "pickup"));
  }, [country, countries, methods]);
  const selected = options.find((m) => m.code === shipping) ?? options.find((m) => m.zone !== "pickup") ?? options[0];
  const isPickup = selected?.zone === "pickup";
  const errors = state && !state.ok ? (state.errors ?? {}) : {};

  // Paystack's hosted payment page is on another origin, so leave via a full navigation.
  useEffect(() => {
    if (state?.ok) {
      setRedirecting(true);
      window.location.assign(state.redirectUrl);
    }
  }, [state]);

  // Bring the first problem into view after a failed submit.
  useEffect(() => {
    if (state && !state.ok) document.querySelector<HTMLElement>("[role=alert]")?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [state]);

  const busy = pending || redirecting;

  return (
    <form action={action} className="grid gap-12 lg:grid-cols-12 lg:gap-16" noValidate={false}>
      <div className="space-y-12 lg:col-span-7">
        {state && !state.ok && (
          <p role="alert" className="border-l-2 border-clay-600 bg-clay-50 py-3 pl-4 pr-4 text-[0.9375rem] text-clay-700">
            {state.message}{" "}
            {state.message.includes("bag") && (
              <Link href="/cart" className="underline underline-offset-4">
                Review bag
              </Link>
            )}
          </p>
        )}

        <section aria-labelledby="contact-title">
          <div className="flex items-baseline justify-between border-b border-line pb-3">
            <h2 id="contact-title" className="font-display text-2xl">
              <span className="mr-3 text-clay-600">1</span>Contact
            </h2>
            {!signedIn && (
              <p className="text-sm text-stone">
                Have an account?{" "}
                <Link href="/account/login?next=/checkout" className="text-ink underline underline-offset-4">
                  Sign in
                </Link>
              </p>
            )}
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Field label="Email" name="email" type="email" required autoComplete="email" defaultValue={defaults.email} error={errors.email} className="sm:col-span-2" hint="Your order confirmation is sent here." />
            <Field label="Full name" name="fullName" required autoComplete="name" defaultValue={address?.fullName ?? defaults.fullName} key={`n-${addressId}`} error={errors.fullName} />
            <Field label="Phone" name="phone" type="tel" required autoComplete="tel" placeholder="+233 …" defaultValue={address?.phone ?? defaults.phone} key={`p-${addressId}`} error={errors.phone} hint="For the courier, on delivery day." />
          </div>
        </section>

        <section aria-labelledby="delivery-title">
          <h2 id="delivery-title" className="border-b border-line pb-3 font-display text-2xl">
            <span className="mr-3 text-clay-600">2</span>Delivery
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {addresses.length > 0 && (
              <Field label="Saved addresses" name="savedAddress" required className="sm:col-span-2">
                <select
                  id="f-savedAddress"
                  className="field"
                  value={addressId}
                  onChange={(e) => {
                    setAddressId(e.target.value);
                    const next = addresses.find((a) => a.id === e.target.value);
                    if (next) setCountry(next.country);
                  }}
                >
                  {addresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.fullName} — {a.line1}, {a.city}
                    </option>
                  ))}
                  <option value="new">Use a new address</option>
                </select>
              </Field>
            )}
            <Field label="Country" name="country" required error={errors.country} className="sm:col-span-2">
              <select id="f-country" name="country" className="field" autoComplete="country" value={country} onChange={(e) => setCountry(e.target.value)}>
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <div key={addressId} className="contents">
              <Field label="Address" name="line1" required={!isPickup} autoComplete="address-line1" placeholder="House number and street, or GhanaPost GPS address" defaultValue={address?.line1} error={errors.line1} className={cx("sm:col-span-2", isPickup && "hidden")} />
              <Field label="Apartment, suite, landmark" name="line2" autoComplete="address-line2" defaultValue={address?.line2 ?? ""} className={cx("sm:col-span-2", isPickup && "hidden")} />
              <Field label="Town / city" name="city" required={!isPickup} autoComplete="address-level2" defaultValue={address?.city} error={errors.city} className={cx(isPickup && "hidden")} />
              {country === "GH" ? (
                <Field label="Region" name="region" required={!isPickup} className={cx(isPickup && "hidden")}>
                  <select id="f-region" name="region" className="field" autoComplete="address-level1" defaultValue={address?.region ?? "Greater Accra"}>
                    {ghanaRegions.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </Field>
              ) : (
                <Field label="State / province" name="region" autoComplete="address-level1" defaultValue={address?.region ?? ""} className={cx(isPickup && "hidden")} />
              )}
              <Field
                label={country === "US" ? "ZIP code" : "Postal code"}
                name="postalCode"
                autoComplete="postal-code"
                required={!isPickup && country !== "GH"}
                defaultValue={address?.postalCode ?? ""}
                error={errors.postalCode}
                hint={country === "GH" ? "Optional in Ghana. A GhanaPost GPS code helps the courier." : undefined}
                className={cx(isPickup && "hidden")}
              />
            </div>
            {signedIn && addressId === "new" && !isPickup && (
              <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2">
                <input type="checkbox" name="saveAddress" value="1" defaultChecked className="h-4 w-4 accent-indigo-800" />
                Save this address to my account
              </label>
            )}
          </div>
        </section>

        <section aria-labelledby="shipping-title">
          <h2 id="shipping-title" className="border-b border-line pb-3 font-display text-2xl">
            <span className="mr-3 text-clay-600">3</span>Delivery method
          </h2>
          <fieldset className="mt-6">
            <legend className="sr-only">Delivery method</legend>
            <div className="divide-y divide-line border border-line bg-paper">
              {options.map((m) => (
                <label key={m.code} className={cx("flex cursor-pointer items-start gap-4 p-4 transition-colors md:p-5", selected?.code === m.code && "bg-clay-50")}>
                  <input type="radio" name="shipping" value={m.code} checked={selected?.code === m.code} onChange={() => setShipping(m.code)} className="mt-1 h-4 w-4 shrink-0 accent-indigo-800" />
                  <span className="flex-1">
                    <span className="block font-medium">{m.name}</span>
                    <span className="mt-0.5 block text-sm text-stone">
                      {m.eta}
                      {m.description && ` · ${m.description}`}
                    </span>
                  </span>
                  <span className="shrink-0">{m.price ? formatMoney(m.price) : "Free"}</span>
                </label>
              ))}
            </div>
            {options.length === 0 && (
              <p role="alert" className="text-sm text-clay-700">
                We do not currently deliver to this country. Please <Link href="/contact" className="underline">contact us</Link>.
              </p>
            )}
            {errors.shipping && <p className="field-error">{errors.shipping}</p>}
          </fieldset>
          <Field label="Order note" name="note" className="mt-6">
            <textarea id="f-note" name="note" className="field !min-h-20" maxLength={500} placeholder="Delivery instructions, gift note…" />
          </Field>
        </section>
      </div>

      {/* ── Order summary ── */}
      <aside aria-labelledby="order-summary" className="lg:col-span-5">
        <div className="bg-paper p-6 md:p-8 lg:sticky lg:top-36">
          <h2 id="order-summary" className="font-display text-2xl">
            Your order
          </h2>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {lines.map((line) => (
              <li key={line.id} className="flex justify-between gap-4 py-4 text-[0.9375rem]">
                <span>
                  {line.name}
                  <span className="block text-sm text-stone">
                    {line.meta} · Qty {line.quantity}
                  </span>
                </span>
                <span className="shrink-0">{formatMoney(line.total)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-3 text-[0.9375rem]">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatMoney(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>
                Shipping
                {selected && <span className="block text-sm text-stone">{selected.name}</span>}
              </dt>
              <dd>{selected ? (selected.price ? formatMoney(selected.price) : "Free") : "—"}</dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-line pt-4">
              <dt className="eyebrow">Total</dt>
              <dd className="font-display text-3xl" data-testid="checkout-total">
                {formatMoney(subtotal + (selected?.price ?? 0))}
              </dd>
            </div>
          </dl>
          <button type="submit" disabled={busy || !selected} aria-busy={busy} className="btn btn-primary mt-7 w-full">
            {redirecting ? "Redirecting to Paystack…" : pending ? "Preparing payment…" : "Continue to payment"}
          </button>
          <p className="mt-4 text-[0.8125rem] leading-relaxed text-stone">
            You will be taken to Paystack to pay securely by card or mobile money. Kumissa never sees or stores your payment details. Your pieces
            are held for you while you pay.
          </p>
          <p className="mt-3 text-[0.8125rem] leading-relaxed text-stone">
            By placing your order you agree to our{" "}
            <Link href="/terms" className="underline underline-offset-2">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/returns" className="underline underline-offset-2">
              returns policy
            </Link>
            .
          </p>
        </div>
      </aside>
    </form>
  );
}
