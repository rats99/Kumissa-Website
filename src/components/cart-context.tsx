"use client";

import Image from "next/image";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CartView } from "@/app/actions/cart";
import { formatMoney } from "@/lib/money";
import { CloseIcon } from "./icons";
import { defaultStyleForCategory, Plate } from "./plate";

type CartContextValue = {
  count: number;
  /** Open the "added to bag" drawer with fresh cart contents. */
  showCart: (cart: CartView) => void;
  setCount: (count: number) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside <CartProvider>");
  return value;
}

export function CartProvider({ initialCount, children }: { initialCount: number; children: ReactNode }) {
  const [count, setCount] = useState(initialCount);
  const [cart, setCart] = useState<CartView | null>(null);
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Keep the badge in sync when the server re-renders the layout.
  useEffect(() => setCount(initialCount), [initialCount]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const showCart = useCallback((next: CartView) => {
    setCart(next);
    setCount(next.count);
    setOpen(true);
  }, []);

  const value = useMemo(() => ({ count, showCart, setCount }), [count, showCart]);

  return (
    <CartContext.Provider value={value}>
      {children}
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        aria-labelledby="cart-drawer-title"
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md bg-paper p-0 text-ink backdrop:bg-indigo-900/40 open:animate-fade-in"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line px-6 py-5">
            <h2 id="cart-drawer-title" className="eyebrow">
              Added to your bag
            </h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="-m-2 p-2">
              <CloseIcon />
            </button>
          </div>
          <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
            {cart?.lines.map((line) => (
              <li key={line.id} className="flex gap-4 py-5">
                <div className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden bg-sand">
                  {line.imageUrl ? (
                    <Image src={line.imageUrl} alt="" fill sizes="80px" className="object-cover" />
                  ) : (
                    <Plate
                      style={line.placeholderStyle ?? defaultStyleForCategory(line.categorySlug)}
                      colour={line.colourHex}
                      className="absolute inset-0 h-full w-full"
                    />
                  )}
                </div>
                <div className="flex flex-1 flex-col text-sm">
                  <p className="font-display text-lg leading-tight">{line.name}</p>
                  <p className="mt-1 text-stone">
                    {line.colour} · {line.size} · Qty {line.quantity}
                  </p>
                  <p className="mt-auto">{formatMoney(line.lineTotal)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-line px-6 py-6">
            <div className="flex items-baseline justify-between">
              <span className="eyebrow text-stone">Subtotal</span>
              <span className="text-lg">{formatMoney(cart?.subtotal ?? 0)}</span>
            </div>
            <p className="mt-1 text-sm text-stone">Shipping is calculated at checkout.</p>
            <div className="mt-5 grid gap-3">
              <Link href="/checkout" onClick={() => setOpen(false)} className="btn btn-primary">
                Checkout
              </Link>
              <Link href="/cart" onClick={() => setOpen(false)} className="btn btn-outline">
                View bag ({count})
              </Link>
            </div>
          </div>
        </div>
      </dialog>
    </CartContext.Provider>
  );
}
