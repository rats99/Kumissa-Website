import { asc } from "drizzle-orm";
import { ShippingMethodForm } from "@/components/admin-inline-forms";
import { PageHeader } from "@/components/admin-ui";
import { db } from "@/db";
import { shippingMethods, type ShippingZone } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Shipping" };

const ZONE_LABELS: Record<ShippingZone, string> = {
  pickup: "Pickup · customers in Ghana",
  ghana: "Ghana",
  west_africa: "International · West Africa",
  africa: "International · rest of Africa",
  europe: "International · UK & Europe",
  north_america: "International · USA & Canada",
  rest_of_world: "International · rest of world",
};

export default async function AdminShippingPage() {
  await requireAdmin();
  const methods = await db.select().from(shippingMethods).orderBy(asc(shippingMethods.position));
  return (
    <>
      <PageHeader
        title="Shipping"
        description="Rates customers see at checkout. Changes apply immediately. Each destination country is matched to one of the zones below; untick “Offered” to stop shipping to a zone."
      />
      <div className="space-y-4">
        {methods.map((m) => (
          <ShippingMethodForm
            key={m.id}
            method={{ id: m.id, name: m.name, description: m.description, eta: m.eta, price: (m.price / 100).toString(), isActive: m.isActive, zoneLabel: ZONE_LABELS[m.zone] }}
          />
        ))}
      </div>
    </>
  );
}
