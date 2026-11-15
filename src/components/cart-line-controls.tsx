"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { removeCartItemAction, updateCartItemAction } from "@/app/actions/cart";
import { useCart } from "./cart-context";
import { MinusIcon, PlusIcon } from "./icons";

export function CartLineControls({ itemId, quantity, max, name }: { itemId: string; quantity: number; max: number; name: string }) {
  const router = useRouter();
  const { setCount } = useCart();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => ReturnType<typeof updateCartItemAction>) =>
    startTransition(async () => {
      const result = await action();
      setError(result.ok ? null : result.error);
      if (result.cart) setCount(result.cart.count);
      router.refresh();
    });

  return (
    <div>
      <div className="flex items-center gap-5">
        <div className="flex h-11 items-center border border-line" role="group" aria-label={`Quantity of ${name}`}>
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={pending}
            onClick={() => run(() => updateCartItemAction(itemId, quantity - 1))}
            className="flex h-full w-10 items-center justify-center disabled:opacity-40"
          >
            <MinusIcon width={13} height={13} />
          </button>
          <span className="w-6 text-center text-sm" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={pending || quantity >= max}
            onClick={() => run(() => updateCartItemAction(itemId, quantity + 1))}
            className="flex h-full w-10 items-center justify-center disabled:opacity-30"
          >
            <PlusIcon width={13} height={13} />
          </button>
        </div>
        <button type="button" disabled={pending} onClick={() => run(() => removeCartItemAction(itemId))} className="eyebrow link-quiet py-3 text-stone hover:text-ink">
          Remove<span className="sr-only"> {name}</span>
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-clay-700">
          {error}
        </p>
      )}
    </div>
  );
}
