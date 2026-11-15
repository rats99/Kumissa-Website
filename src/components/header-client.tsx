"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "./cart-context";
import { BagIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "./icons";

type Category = { slug: string; name: string };

export function HeaderClient({ categories, signedIn, isAdmin }: { categories: Category[]; signedIn: boolean; isAdmin: boolean }) {
  const pathname = usePathname();
  const { count } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuRef = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  // Close overlays whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    const dialog = menuRef.current;
    if (!dialog) return;
    if (menuOpen && !dialog.open) dialog.showModal();
    if (!menuOpen && dialog.open) dialog.close();
  }, [menuOpen]);

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  const links = [
    { href: "/shop", label: "Shop all" },
    { href: "/shop/new-arrivals", label: "New arrivals" },
    ...categories.map((c) => ({ href: `/shop/${c.slug}`, label: c.name })),
    { href: "/about", label: "About" },
  ];
  const isCurrent = (href: string) => (href === "/shop" ? pathname === "/shop" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bone/95 backdrop-blur-sm">
      <div className="container-page relative grid h-16 grid-cols-[1fr_auto_1fr] items-center lg:h-[4.5rem]">
        {/* Left */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="-ml-2.5 flex h-11 w-11 items-center justify-center lg:hidden"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon />
          </button>
          <button
            type="button"
            className="flex h-11 items-center gap-2.5 max-lg:w-11 max-lg:justify-center lg:-ml-1 lg:px-1"
            aria-label="Search"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((v) => !v)}
          >
            <SearchIcon />
            <span className="eyebrow hidden lg:inline">Search</span>
          </button>
        </div>

        {/* Wordmark */}
        <Link href="/" aria-label="Kumissa — home" className="font-display text-[1.6rem] font-normal tracking-[0.3em] lg:text-[1.9rem]">
          <span className="-mr-[0.3em] block pl-px">KUMISSA</span>
        </Link>

        {/* Right */}
        <div className="flex items-center justify-end">
          <Link
            href={signedIn ? "/account" : "/account/login"}
            aria-label={signedIn ? "Your account" : "Sign in"}
            className="hidden h-11 w-11 items-center justify-center lg:flex"
          >
            <UserIcon />
          </Link>
          <Link href="/wishlist" aria-label="Wishlist" className="flex h-11 w-11 items-center justify-center">
            <HeartIcon />
          </Link>
          <Link href="/cart" aria-label={`Shopping bag, ${count} ${count === 1 ? "item" : "items"}`} className="relative -mr-2.5 flex h-11 w-11 items-center justify-center">
            <BagIcon />
            {count > 0 && (
              <span className="absolute right-0.5 top-1 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-clay-600 px-1 text-[0.625rem] font-semibold text-paper">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Desktop navigation */}
      <nav aria-label="Main" className="hidden border-t border-line/70 lg:block">
        <ul className="container-page flex h-11 items-center justify-center gap-8 xl:gap-10">
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} aria-current={isCurrent(link.href) ? "page" : undefined} className="eyebrow link-quiet">
                {link.label}
              </Link>
            </li>
          ))}
          {isAdmin && (
            <li>
              <Link href="/admin" className="eyebrow link-quiet text-clay-700">
                Admin
              </Link>
            </li>
          )}
        </ul>
      </nav>

      {/* Search panel */}
      {searchOpen && (
        <div className="absolute inset-x-0 top-full border-b border-line bg-paper animate-fade-in">
          <form action="/shop" role="search" className="container-page flex items-center gap-4 py-5">
            <SearchIcon className="shrink-0 text-stone" />
            <input
              ref={searchInput}
              type="search"
              name="q"
              required
              placeholder="Search dresses, fabrics, colours…"
              aria-label="Search products"
              className="w-full bg-transparent font-display text-xl font-light outline-none placeholder:text-stone/70 md:text-2xl"
              onKeyDown={(e) => e.key === "Escape" && setSearchOpen(false)}
            />
            <button type="submit" className="eyebrow link shrink-0">
              Search
            </button>
            <button type="button" aria-label="Close search" onClick={() => setSearchOpen(false)} className="-mr-2 p-2">
              <CloseIcon />
            </button>
          </form>
        </div>
      )}

      {/* Mobile menu */}
      <dialog
        ref={menuRef}
        onClose={() => setMenuOpen(false)}
        aria-label="Menu"
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-bone p-0 text-ink open:animate-fade-in lg:hidden"
      >
        <div className="flex h-full flex-col overflow-y-auto">
          <div className="container-page flex h-16 shrink-0 items-center justify-between border-b border-line">
            <span className="eyebrow">Menu</span>
            <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="-mr-2.5 flex h-11 w-11 items-center justify-center">
              <CloseIcon />
            </button>
          </div>
          <nav aria-label="Mobile" className="container-page flex-1 py-8">
            <ul className="space-y-1">
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={isCurrent(link.href) ? "page" : undefined}
                    className="block py-1.5 font-display text-[2rem] font-light leading-tight tracking-tight aria-[current=page]:italic aria-[current=page]:text-clay-600"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-8">
              {[
                { href: signedIn ? "/account" : "/account/login", label: signedIn ? "My account" : "Sign in" },
                { href: "/wishlist", label: "Wishlist" },
                { href: "/shipping", label: "Shipping" },
                { href: "/returns", label: "Returns" },
                { href: "/size-guide", label: "Size guide" },
                { href: "/contact", label: "Contact" },
                ...(isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
              ].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="eyebrow block py-2">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className="container-page pb-8 text-sm text-stone">Made in Accra, in limited editions, from deadstock fabric.</p>
        </div>
      </dialog>
    </header>
  );
}
