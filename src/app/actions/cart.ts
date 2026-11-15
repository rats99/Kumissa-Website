"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addToCart, getCart, removeCartItem, toggleWishlist, updateCartItem, type Cart } from "@/lib/cart";
import { ensureOwner, getOwner } from "@/lib/guest";
import { rateLimitVisitor } from "@/lib/rate-limit";

/** A trimmed, serialisable view of the cart for client components. */
export type CartView = {
  count: number;
  subtotal: number;
  lines: {
    id: string;
    slug: string;
    name: string;
    size: string;
    colour: string;
    colourHex: string;
    quantity: number;
    lineTotal: number;
    imageUrl: string | null;
    placeholderStyle: string | null;
    categorySlug: string;
  }[];
};

function toView(cart: Cart): CartView {
  return {
    count: cart.count,
    subtotal: cart.subtotal,
    lines: cart.lines.map((l) => ({
      id: l.id,
      slug: l.product.slug,
      name: l.product.name,
      size: l.size,
      colour: l.colour,
      colourHex: l.product.colours.find((c) => c.name === l.colour)?.hex ?? l.product.colours[0]?.hex ?? "#b9562f",
      quantity: l.quantity,
      lineTotal: l.lineTotal,
      imageUrl: l.product.images[0]?.url ?? null,
      placeholderStyle: l.product.placeholderStyle,
      categorySlug: l.product.categorySlug,
    })),
  };
}

const addSchema = z.object({
  productId: z.string().uuid(),
  size: z.string().min(1).max(20),
  colour: z.string().min(1).max(40),
  quantity: z.number().int().min(1).max(20),
});

export type CartActionResult = { ok: true; cart: CartView } | { ok: false; error: string; cart?: CartView };

export async function addToCartAction(input: z.input<typeof addSchema>): Promise<CartActionResult> {
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please select a size." };
  if (!(await rateLimitVisitor("cart", 120, 60))) return { ok: false, error: "Too many requests. Please wait a moment." };
  const owner = await ensureOwner();
  const result = await addToCart(owner, parsed.data);
  revalidatePath("/", "layout");
  const cart = toView(await getCart(owner));
  return result.ok ? { ok: true, cart } : { ok: false, error: result.error, cart };
}

export async function updateCartItemAction(itemId: string, quantity: number): Promise<CartActionResult> {
  const owner = await getOwner();
  if (!owner || typeof itemId !== "string" || !Number.isInteger(quantity) || quantity < 0 || quantity > 20) {
    return { ok: false, error: "Could not update your bag." };
  }
  const result = await updateCartItem(owner, itemId, quantity);
  revalidatePath("/", "layout");
  const cart = toView(await getCart(owner));
  return result.ok ? { ok: true, cart } : { ok: false, error: result.error, cart };
}

export async function removeCartItemAction(itemId: string): Promise<CartActionResult> {
  const owner = await getOwner();
  if (!owner || typeof itemId !== "string") return { ok: false, error: "Could not update your bag." };
  await removeCartItem(owner, itemId);
  revalidatePath("/", "layout");
  return { ok: true, cart: toView(await getCart(owner)) };
}

export async function toggleWishlistAction(productId: string): Promise<{ saved: boolean }> {
  if (!z.string().uuid().safeParse(productId).success) return { saved: false };
  if (!(await rateLimitVisitor("wishlist", 120, 60))) return { saved: false };
  const owner = await ensureOwner();
  const saved = await toggleWishlist(owner, productId);
  revalidatePath("/", "layout");
  return { saved };
}
