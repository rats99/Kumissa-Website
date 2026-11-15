import type { Metadata } from "next";
import { ContentPage, HelpAside } from "@/components/content-page";
import { formatMoney } from "@/lib/money";
import { getActiveShippingMethods } from "@/lib/shipping";

export const metadata: Metadata = {
  title: "Shipping & delivery",
  description: "Delivery within Ghana, studio pickup in Accra and DHL Express international shipping. Current rates and delivery times.",
  alternates: { canonical: "/shipping" },
};

export default async function ShippingPage() {
  // Rates come straight from the database, so this page always matches checkout.
  const methods = await getActiveShippingMethods();
  const groups = [
    { title: "Ghana", rows: methods.filter((m) => m.zone === "ghana" || m.zone === "pickup") },
    { title: "International — DHL Express", rows: methods.filter((m) => m.zone !== "ghana" && m.zone !== "pickup") },
  ];
  return (
    <ContentPage
      eyebrow="Help"
      title="Shipping & delivery"
      intro="We dispatch from our studio in Accra. Orders are usually prepared within two working days; you will receive an email as soon as yours is on its way."
      aside={<HelpAside />}
    >
      {groups.map(
        (group) =>
          group.rows.length > 0 && (
            <section key={group.title}>
              <h2>{group.title}</h2>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[28rem] text-left text-[0.9375rem]">
                  <thead>
                    <tr className="border-b border-ink/30">
                      <th scope="col" className="eyebrow py-3 pr-4 font-medium text-stone">Service</th>
                      <th scope="col" className="eyebrow py-3 pr-4 font-medium text-stone">Delivery time</th>
                      <th scope="col" className="eyebrow py-3 text-right font-medium text-stone">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {group.rows.map((m) => (
                      <tr key={m.code}>
                        <td className="py-3 pr-4">{m.name}</td>
                        <td className="py-3 pr-4">{m.eta}</td>
                        <td className="py-3 text-right">{m.price ? formatMoney(m.price) : "Free"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ),
      )}
      <h2>Good to know</h2>
      <ul>
        <li>Delivery times are estimates from the day of dispatch and exclude weekends and public holidays.</li>
        <li>International parcels travel with DHL Express and are tracked and signed for. Your tracking number is included in your shipping email.</li>
        <li>
          Orders shipped outside Ghana may be subject to import duties and taxes, charged by your country’s customs on delivery. These are not
          included in our prices and are the responsibility of the recipient.
        </li>
        <li>All prices are in Ghanaian cedi (GH₵). If you pay with a card issued elsewhere, your bank will convert the amount at its own rate.</li>
        <li>Studio pickup is by appointment in Accra. We will message you to arrange a time once your order is ready.</li>
      </ul>
      <h2>If something goes wrong</h2>
      <p>
        If your parcel is delayed, arrives damaged or goes missing, write to us with your order number and we will take it up with the courier
        on your behalf.
      </p>
    </ContentPage>
  );
}
