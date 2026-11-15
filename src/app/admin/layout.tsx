import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/app/actions/account";
import { requireAdmin } from "@/lib/auth";
import { paystackMode } from "@/lib/paystack";

export const metadata: Metadata = { title: { default: "Admin", template: "%s — Kumissa Admin" }, robots: { index: false, follow: false } };

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/requests", label: "Requests" },
  { href: "/admin/shipping", label: "Shipping" },
  { href: "/admin/imagery", label: "Imagery" },
];

const MODE = {
  live: { label: "Paystack: live", className: "bg-indigo-600 text-paper" },
  test: { label: "Paystack: test mode", className: "bg-clay-100 text-clay-700" },
  unconfigured: { label: "Paystack: not configured", className: "bg-clay-600 text-paper" },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const mode = MODE[paystackMode()];
  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="border-b border-line bg-indigo-900 text-paper lg:sticky lg:top-0 lg:h-dvh lg:border-b-0">
        <div className="flex h-full flex-col lg:py-7">
          <div className="flex items-center justify-between px-5 py-4 lg:block lg:px-7 lg:py-0">
            <Link href="/admin" aria-label="Kumissa admin">
              <span className="logo h-10 lg:h-14" />
            </Link>
            <p className="eyebrow text-paper/60 lg:mt-1">Admin</p>
          </div>
          <nav aria-label="Admin" className="lg:mt-8 lg:flex-1">
            <ul className="no-scrollbar flex overflow-x-auto px-3 pb-2 lg:block lg:px-4 lg:pb-0">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="block whitespace-nowrap px-3 py-2.5 text-[0.9375rem] text-paper/85 hover:bg-paper/10 hover:text-paper">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hidden space-y-3 px-7 text-sm lg:block">
            <p className={`eyebrow inline-block px-2 py-1 ${mode.className}`}>{mode.label}</p>
            <p className="truncate text-paper/60">{admin.email}</p>
            <Link href="/" className="block text-paper/85 hover:text-paper">
              View storefront ↗
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="text-paper/85 hover:text-paper">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-8 md:px-10 md:py-10">{children}</main>
    </div>
  );
}
