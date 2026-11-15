import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Kumissa in Accra about an order, sizing, or requesting a sold-out design in another fabric.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <div className="container-page pb-24 pt-12 md:pt-20">
      <header className="max-w-3xl">
        <p className="eyebrow text-stone">Contact</p>
        <h1 className="display mt-5 text-5xl md:text-7xl">
          Write <em className="text-clay-600">to us.</em>
        </h1>
        <p className="mt-6 max-w-2xl text-[1.0625rem] leading-relaxed text-ink/80">
          Questions about an order, a fit, or a piece you missed? We are a small studio and answer every message ourselves, usually within two
          working days.
        </p>
      </header>
      <div className="mt-12 grid gap-14 border-t border-line pt-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          <ContactForm />
        </div>
        <aside className="space-y-8 lg:col-span-4 lg:col-start-9">
          <div>
            <h2 className="eyebrow text-stone">Email</h2>
            <p className="mt-2 font-display text-2xl">
              <a href={`mailto:${SITE.email}`} className="link-quiet">
                {SITE.email}
              </a>
            </p>
          </div>
          <div>
            <h2 className="eyebrow text-stone">Studio</h2>
            <p className="mt-2 leading-relaxed">
              {SITE.studio}
              <br />
              Visits and pickups by appointment.
            </p>
          </div>
          <div>
            <h2 className="eyebrow text-stone">Requesting a design</h2>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink/80">
              If a piece has sold out, use the <strong className="font-medium">Request this design</strong> button on its page — or tell us here
              which design you have in mind. We cannot remake a piece in its original fabric, but we may be able to make it in another.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
