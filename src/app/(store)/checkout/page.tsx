import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout-form";
import { db } from "@/db";
import { addresses } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { COUNTRIES, getCountry, GHANA_REGIONS } from "@/lib/countries";
import { getOwner } from "@/lib/guest";
import { getActiveShippingMethods } from "@/lib/shipping";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

const NOTICES: Record<string, string> = {
  failed: "Your payment was not successful and you have not been charged. Please try again or use a different payment method.",
  cancelled: "Your payment was not completed, so no money has been taken. Your bag is saved — you can try again whenever you are ready.",
};

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const [owner, user, methods] = await Promise.all([getOwner(), getCurrentUser(), getActiveShippingMethods()]);
  const cart = await getCart(owner);
  if (cart.lines.length === 0 || cart.hasIssues) redirect("/cart");
  const saved = user ? await db.select().from(addresses).where(eq(addresses.userId, user.id)) : [];

  return (
    <div className="container-page pb-24 pt-10 md:pt-14">
      <nav aria-label="Breadcrumb" className="eyebrow text-stone">
        <Link href="/cart" className="link-quiet">
          Bag
        </Link>
        <span aria-hidden> / </span>
        <span aria-current="page" className="text-ink">
          Checkout
        </span>
        <span aria-hidden> / </span>Payment
      </nav>
      <h1 className="display mt-4 text-5xl md:text-6xl">Checkout</h1>
      {params.payment && NOTICES[params.payment] && (
        <p role="alert" className="mt-8 border-l-2 border-clay-600 bg-clay-50 py-3 pl-4 pr-4 text-[0.9375rem] text-clay-700">
          {NOTICES[params.payment]}
        </p>
      )}
      <div className="mt-10">
        <CheckoutForm
          methods={methods}
          countries={COUNTRIES}
          ghanaRegions={GHANA_REGIONS}
          lines={cart.lines.map((l) => ({ id: l.id, name: l.product.name, meta: `${l.colour} · ${l.size}`, quantity: l.quantity, total: l.lineTotal }))}
          subtotal={cart.subtotal}
          defaults={{ email: user?.email ?? "", fullName: user?.name ?? "", phone: user?.phone ?? "" }}
          addresses={saved.map(({ id, fullName, phone, line1, line2, city, region, postalCode, country, isDefault }) => ({ id, fullName, phone, line1, line2, city, region, postalCode, country, isDefault }))}
          signedIn={!!user}
          initialCountry={getCountry(params.country ?? "") ? params.country! : "GH"}
          initialShipping={params.ship ?? ""}
        />
      </div>
    </div>
  );
}
