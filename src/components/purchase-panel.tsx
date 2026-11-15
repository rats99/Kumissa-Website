"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { addToCartAction } from "@/app/actions/cart";
import type { ProductColour } from "@/db/schema";
import { cx } from "@/lib/format";
import { useCart } from "./cart-context";
import { MinusIcon, PlusIcon } from "./icons";

export function PurchasePanel({
  productId,
  sizes,
  colours,
  available,
  sizeStock,
}: {
  productId: string;
  sizes: string[];
  colours: ProductColour[];
  /** Total pieces available across all sizes. */
  available: number;
  /** Pieces available in each size. */
  sizeStock: Record<string, number>;
}) {
  const { showCart } = useCart();
  const inStock = sizes.filter((s) => (sizeStock[s] ?? 0) > 0);
  const [size, setSize] = useState<string | null>(inStock.length === 1 ? inStock[0] : null);
  const [colour, setColour] = useState(colours[0]?.name ?? "");
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const soldOut = available <= 0;
  const sizeLeft = size ? (sizeStock[size] ?? 0) : available;

  const add = () => {
    if (!size) {
      setError("Please select a size.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await addToCartAction({ productId, size, colour, quantity });
      if (result.ok) {
        showCart(result.cart);
        setQuantity(1);
      } else setError(result.error);
    });
  };

  return (
    <div className="space-y-7">
      {colours.length > 0 && (
        <fieldset>
          <legend className="eyebrow text-stone">
            Colour <span className="ml-2 normal-case tracking-normal text-ink">{colour}</span>
          </legend>
          <div className="mt-3 flex flex-wrap gap-3">
            {colours.map((c) => (
              <label key={c.name} className="relative cursor-pointer">
                <input type="radio" name="colour" value={c.name} checked={colour === c.name} onChange={() => setColour(c.name)} className="peer sr-only" />
                <span
                  className="block h-9 w-9 rounded-full border border-ink/15 ring-offset-[3px] ring-offset-bone peer-checked:ring-1 peer-checked:ring-ink peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500"
                  style={{ background: c.hex }}
                />
                <span className="sr-only">{c.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <div className="flex items-baseline justify-between">
          <legend className="eyebrow float-left text-stone">Size</legend>
          <Link href="/size-guide" className="eyebrow link-quiet text-stone hover:text-ink">
            Size guide
          </Link>
        </div>
        <div className="mt-3 grid grid-cols-5 gap-2">
          {sizes.map((s) => {
            const gone = (sizeStock[s] ?? 0) <= 0;
            return (
              <label key={s} className={cx("relative", gone ? "cursor-not-allowed" : "cursor-pointer")} title={gone ? `Size ${s} is sold out` : undefined}>
                <input
                  type="radio"
                  name="size"
                  value={s}
                  checked={size === s}
                  disabled={gone}
                  aria-label={gone ? `${s}, sold out` : s}
                  onChange={() => {
                    setSize(s);
                    setQuantity(1);
                    setError(null);
                  }}
                  className="peer sr-only"
                />
                <span
                  className={cx(
                    "flex h-12 items-center justify-center border text-sm transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-500",
                    gone
                      ? "border-line text-stone/60 line-through"
                      : "border-line hover:border-ink peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper",
                  )}
                >
                  {s}
                </span>
              </label>
            );
          })}
        </div>
        {size && !soldOut && sizeLeft <= 3 && (
          <p className="eyebrow mt-3 text-clay-700" role="status">
            {sizeLeft === 1 ? `Last one in size ${size}` : `Only ${sizeLeft} left in size ${size}`}
          </p>
        )}
        {!soldOut && inStock.length < sizes.length && !size && <p className="mt-3 text-sm text-stone">Crossed-out sizes have sold out.</p>}
      </fieldset>

      {!soldOut && (
        <div className="flex gap-3">
          <div className="flex h-[3.25rem] items-center border border-line" role="group" aria-label="Quantity">
            <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="flex h-full w-11 items-center justify-center disabled:opacity-30">
              <MinusIcon width={14} height={14} />
            </button>
            <span className="w-7 text-center text-sm" aria-live="polite">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              disabled={quantity >= sizeLeft}
              onClick={() => setQuantity((q) => Math.min(sizeLeft, q + 1))}
              className="flex h-full w-11 items-center justify-center disabled:opacity-30"
            >
              <PlusIcon width={14} height={14} />
            </button>
          </div>
          <button type="button" onClick={add} disabled={pending} aria-busy={pending} className="btn btn-primary flex-1">
            {pending ? "Adding…" : "Add to bag"}
          </button>
        </div>
      )}
      {soldOut && (
        <button type="button" disabled className="btn btn-primary w-full">
          Out of stock
        </button>
      )}
      {error && (
        <p role="alert" className="border-l-2 border-clay-600 py-1 pl-4 text-sm text-clay-700">
          {error}
        </p>
      )}
    </div>
  );
}
