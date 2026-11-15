"use client";

import { useOptimistic, useTransition } from "react";
import { toggleWishlistAction } from "@/app/actions/cart";
import { cx } from "@/lib/format";
import { HeartIcon } from "./icons";

export function WishlistButton({
  productId,
  productName,
  saved,
  variant = "icon",
}: {
  productId: string;
  productName: string;
  saved: boolean;
  variant?: "icon" | "button";
}) {
  const [pending, startTransition] = useTransition();
  const [optimisticSaved, setOptimisticSaved] = useOptimistic(saved);

  const toggle = () =>
    startTransition(async () => {
      setOptimisticSaved(!optimisticSaved);
      await toggleWishlistAction(productId);
    });

  if (variant === "button") {
    return (
      <button type="button" onClick={toggle} aria-pressed={optimisticSaved} disabled={pending} className="btn btn-outline w-full">
        <HeartIcon filled={optimisticSaved} width={16} height={16} className={optimisticSaved ? "text-clay-600" : ""} />
        {optimisticSaved ? "Saved to wishlist" : "Add to wishlist"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={optimisticSaved}
      aria-label={optimisticSaved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
      className={cx(
        "flex h-11 w-11 items-center justify-center transition-colors",
        optimisticSaved ? "text-clay-600" : "text-ink/70 hover:text-ink",
      )}
    >
      <HeartIcon filled={optimisticSaved} />
    </button>
  );
}
