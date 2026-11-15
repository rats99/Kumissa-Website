import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/app/actions/account";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

const NAV = [
  { href: "/account", label: "Overview" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/details", label: "Details" },
  { href: "/wishlist", label: "Wishlist" },
];

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="container-page pb-24 pt-10 md:pt-16">
      <p className="eyebrow text-stone">My account</p>
      <h1 className="display mt-4 text-5xl md:text-6xl">
        Hello, <em>{user.name.split(" ")[0]}.</em>
      </h1>
      <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-16">
        <nav aria-label="Account" className="lg:col-span-3">
          <ul className="no-scrollbar -mx-5 flex gap-6 overflow-x-auto border-y border-line px-5 lg:mx-0 lg:block lg:border-y-0 lg:px-0">
            {NAV.map((item) => (
              <li key={item.href} className="lg:border-b lg:border-line">
                <Link href={item.href} className="eyebrow block whitespace-nowrap py-4 hover:text-clay-600">
                  {item.label}
                </Link>
              </li>
            ))}
            {user.role === "admin" && (
              <li className="lg:border-b lg:border-line">
                <Link href="/admin" className="eyebrow block whitespace-nowrap py-4 text-clay-700">
                  Admin
                </Link>
              </li>
            )}
            <li>
              <form action={logoutAction}>
                <button type="submit" className="eyebrow whitespace-nowrap py-4 text-stone hover:text-ink">
                  Sign out
                </button>
              </form>
            </li>
          </ul>
        </nav>
        <div className="lg:col-span-9">{children}</div>
      </div>
    </div>
  );
}
