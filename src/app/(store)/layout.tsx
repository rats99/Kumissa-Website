import { CartProvider } from "@/components/cart-context";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCartCount } from "@/lib/cart";
import { getOwner } from "@/lib/guest";
import { SITE } from "@/lib/site";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const count = await getCartCount(await getOwner());
  const organisation = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE.name,
    url: process.env.APP_URL ?? "http://localhost:3000",
    description: SITE.description,
    address: { "@type": "PostalAddress", addressLocality: "Accra", addressCountry: "GH" },
  };
  return (
    <CartProvider initialCount={count}>
      <a href="#main" className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organisation).replace(/</g, "\\u003c") }} />
    </CartProvider>
  );
}
