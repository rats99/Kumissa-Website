import Link from "next/link";
import { getCategories } from "@/lib/products";
import { NAV_HELP, SITE } from "@/lib/site";
import { NewsletterForm } from "./newsletter-form";

export async function SiteFooter() {
  const categories = await getCategories();
  const columns = [
    {
      title: "Shop",
      links: [
        { href: "/shop/new-arrivals", label: "New arrivals" },
        ...categories.map((c) => ({ href: `/shop/${c.slug}`, label: c.name })),
        { href: "/shop", label: "All pieces" },
      ],
    },
    {
      title: "Kumissa",
      links: [
        { href: "/about", label: "Our approach" },
        { href: "/about#deadstock", label: "On deadstock fabric" },
        { href: "/contact", label: "Request a design" },
        { href: SITE.instagram, label: "Instagram" },
      ],
    },
    { title: "Help", links: NAV_HELP },
    {
      title: "Account",
      links: [
        { href: "/account", label: "My account" },
        { href: "/account/orders", label: "Orders" },
        { href: "/wishlist", label: "Wishlist" },
        { href: "/cart", label: "Shopping bag" },
      ],
    },
  ];
  return (
    <footer className="bg-indigo-900 text-paper">
      <div className="container-page grid gap-14 py-16 lg:grid-cols-12 lg:gap-10 lg:py-24">
        <div className="lg:col-span-5">
          <h2 className="display text-4xl md:text-5xl">
            First to know, <em className="text-clay-400">before it’s gone.</em>
          </h2>
          <p className="mt-5 max-w-sm text-paper/75">
            Editions are small and do not return. Join the list to hear when a new one is cut — a few letters a season, nothing more.
          </p>
          <div className="mt-8">
            <NewsletterForm />
          </div>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 lg:col-span-7 lg:pl-10">
          {columns.map((column) => (
            <div key={column.title}>
              <h3 className="eyebrow text-paper/55">{column.title}</h3>
              <ul className="mt-5 space-y-3 text-[0.9375rem]">
                {column.links.map((link) => (
                  <li key={link.href + link.label}>
                    {link.href.startsWith("http") ? (
                      <a href={link.href} target="_blank" rel="noopener noreferrer" className="link-quiet">
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href} className="link-quiet">
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="container-page" aria-hidden>
        <p className="select-none border-t border-paper/15 pt-8 text-center font-display text-[19vw] font-light leading-[0.8] tracking-[0.08em] text-paper/[0.07] lg:text-[15rem]">
          KUMISSA
        </p>
      </div>
      <div className="container-page flex flex-col gap-4 py-8 text-[0.8125rem] text-paper/60 md:flex-row md:items-center md:justify-between">
        <p>
          © {new Date().getFullYear()} Kumissa · {SITE.studio}
        </p>
        <p>Prices in Ghanaian cedi (GH₵). Payments are processed securely by Paystack.</p>
        <ul className="flex gap-6">
          <li>
            <Link href="/privacy" className="link-quiet">
              Privacy
            </Link>
          </li>
          <li>
            <Link href="/terms" className="link-quiet">
              Terms
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}
