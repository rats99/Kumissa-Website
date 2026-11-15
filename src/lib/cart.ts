import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { cartItems, carts, products, wishlistItems } from "@/db/schema";
import type { Owner } from "./guest";
import { getAvailable, getSizeAvailability } from "./inventory";
import { getProductsByIds, type ProductSummary } from "./products";

export type CartLine = {
  id: string;
  productId: string;
  size: string;
  colour: string;
  quantity: number;
  product: ProductSummary;
  lineTotal: number;
  /** Pieces of this size that can be bought right now. */
  available: number;
  /** Set when the cart asks for more than can currently be bought. */
  issue: "sold_out" | "reduced" | null;
};

export type Cart = { id: string | null; lines: CartLine[]; subtotal: number; count: number; hasIssues: boolean };

const EMPTY: Cart = { id: null, lines: [], subtotal: 0, count: 0, hasIssues: false };

const ownerWhere = (owner: Owner) => (owner.userId ? eq(carts.userId, owner.userId) : eq(carts.guestId, owner.guestId!));

async function findCartId(owner: Owner): Promise<string | null> {
  const [cart] = await db.select({ id: carts.id }).from(carts).where(ownerWhere(owner)).limit(1);
  return cart?.id ?? null;
}

async function getOrCreateCartId(owner: Owner): Promise<string> {
  const existing = await findCartId(owner);
  if (existing) return existing;
  const [cart] = await db
    .insert(carts)
    .values(owner.userId ? { userId: owner.userId } : { guestId: owner.guestId })
    .returning({ id: carts.id });
  return cart.id;
}

export async function getCart(owner: Owner | null): Promise<Cart> {
  if (!owner) return EMPTY;
  const cartId = await findCartId(owner);
  if (!cartId) return EMPTY;
  const items = await db.select().from(cartItems).where(eq(cartItems.cartId, cartId)).orderBy(asc(cartItems.createdAt));
  if (items.length === 0) return { ...EMPTY, id: cartId };
  const productList = await getProductsByIds([...new Set(items.map((i) => i.productId))]);
  const byId = new Map(productList.map((p) => [p.id, p]));

  // Stock is counted per size and shared by that size's colours, so allocate it line by line.
  const bySize = await getSizeAvailability(productList.map((p) => p.id));
  const remaining = new Map<string, number>();
  const lines: CartLine[] = [];
  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product) continue; // product was deactivated or deleted
    const key = `${product.id}\u0000${item.size}`;
    const available = bySize.get(product.id)?.[item.size] ?? 0;
    const left = remaining.get(key) ?? available;
    const issue = left <= 0 ? "sold_out" : left < item.quantity ? "reduced" : null;
    remaining.set(key, Math.max(0, left - item.quantity));
    lines.push({
      id: item.id,
      productId: item.productId,
      size: item.size,
      colour: item.colour,
      quantity: item.quantity,
      product,
      lineTotal: product.price * item.quantity,
      available: left,
      issue,
    });
  }
  return {
    id: cartId,
    lines,
    subtotal: lines.reduce((sum, l) => sum + l.lineTotal, 0),
    count: lines.reduce((sum, l) => sum + l.quantity, 0),
    hasIssues: lines.some((l) => l.issue),
  };
}

export async function getCartCount(owner: Owner | null): Promise<number> {
  if (!owner) return 0;
  const [row] = await db
    .select({ count: sql<number>`COALESCE(SUM(${cartItems.quantity}), 0)` })
    .from(cartItems)
    .innerJoin(carts, eq(carts.id, cartItems.cartId))
    .innerJoin(products, and(eq(products.id, cartItems.productId), eq(products.isActive, true)))
    .where(ownerWhere(owner));
  return Number(row?.count ?? 0);
}

export type CartResult = { ok: true } | { ok: false; error: string };

/** How many of this product and size are already in the cart (across colours). */
async function quantityInCart(cartId: string, productId: string, size: string, exceptItemId?: string) {
  const rows = await db
    .select({ id: cartItems.id, quantity: cartItems.quantity })
    .from(cartItems)
    .where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId), eq(cartItems.size, size)));
  return rows.filter((r) => r.id !== exceptItemId).reduce((sum, r) => sum + r.quantity, 0);
}

export async function addToCart(
  owner: Owner,
  input: { productId: string; size: string; colour: string; quantity: number },
): Promise<CartResult> {
  const [product] = await db
    .select({ id: products.id, sizes: products.sizes, colours: products.colours, isActive: products.isActive })
    .from(products)
    .where(eq(products.id, input.productId));
  if (!product || !product.isActive) return { ok: false, error: "This piece is no longer available." };
  if (!product.sizes.includes(input.size)) return { ok: false, error: "Please select a size." };
  if (!product.colours.some((c) => c.name === input.colour)) return { ok: false, error: "Please select a colour." };
  const { available } = await getAvailable(db, product.id, input.size);
  if (available <= 0) return { ok: false, error: `Size ${input.size} has sold out.` };

  const cartId = await getOrCreateCartId(owner);
  const already = await quantityInCart(cartId, product.id, input.size);
  if (already + input.quantity > available) {
    const left = available - already;
    return {
      ok: false,
      error:
        left <= 0
          ? `You already have the last ${already === 1 ? "piece" : `${already} pieces`} in size ${input.size} in your bag.`
          : `Only ${left} more in size ${input.size} ${left === 1 ? "is" : "are"} available.`,
    };
  }
  await db
    .insert(cartItems)
    .values({ cartId, productId: product.id, size: input.size, colour: input.colour, quantity: input.quantity })
    .onConflictDoUpdate({
      target: [cartItems.cartId, cartItems.productId, cartItems.size, cartItems.colour],
      set: { quantity: sql`${cartItems.quantity} + ${input.quantity}` },
    });
  await db.update(carts).set({ updatedAt: new Date() }).where(eq(carts.id, cartId));
  return { ok: true };
}

export async function updateCartItem(owner: Owner, itemId: string, quantity: number): Promise<CartResult> {
  const cartId = await findCartId(owner);
  if (!cartId) return { ok: false, error: "Your bag is empty." };
  const [item] = await db.select().from(cartItems).where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cartId)));
  if (!item) return { ok: false, error: "That item is no longer in your bag." };
  if (quantity <= 0) {
    await db.delete(cartItems).where(eq(cartItems.id, item.id));
    return { ok: true };
  }
  const { available } = await getAvailable(db, item.productId, item.size);
  const others = await quantityInCart(cartId, item.productId, item.size, item.id);
  const max = available - others;
  if (quantity > max) {
    if (max > 0) await db.update(cartItems).set({ quantity: max }).where(eq(cartItems.id, item.id));
    return {
      ok: false,
      error: max <= 0 ? "This piece has sold out." : `Only ${max} ${max === 1 ? "piece is" : "pieces are"} available.`,
    };
  }
  await db.update(cartItems).set({ quantity }).where(eq(cartItems.id, item.id));
  return { ok: true };
}

export async function removeCartItem(owner: Owner, itemId: string) {
  const cartId = await findCartId(owner);
  if (cartId) await db.delete(cartItems).where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cartId)));
}

/** On sign-in, fold the visitor's guest cart and wishlist into their account. */
export async function mergeGuestIntoUser(guestId: string, userId: string) {
  const guestCartId = await findCartId({ guestId });
  if (guestCartId) {
    const userCartId = await findCartId({ userId });
    if (!userCartId) {
      await db.update(carts).set({ guestId: null, userId }).where(eq(carts.id, guestCartId));
    } else {
      const items = await db.select().from(cartItems).where(eq(cartItems.cartId, guestCartId));
      for (const item of items) {
        await db
          .insert(cartItems)
          .values({ cartId: userCartId, productId: item.productId, size: item.size, colour: item.colour, quantity: item.quantity })
          .onConflictDoNothing();
      }
      await db.delete(carts).where(eq(carts.id, guestCartId));
    }
  }
  const saved = await db.select({ productId: wishlistItems.productId }).from(wishlistItems).where(eq(wishlistItems.guestId, guestId));
  if (saved.length) {
    await db
      .insert(wishlistItems)
      .values(saved.map((s) => ({ userId, productId: s.productId })))
      .onConflictDoNothing();
    await db.delete(wishlistItems).where(eq(wishlistItems.guestId, guestId));
  }
}

/* ── Wishlist ── */

const wishWhere = (owner: Owner) =>
  owner.userId ? eq(wishlistItems.userId, owner.userId) : eq(wishlistItems.guestId, owner.guestId!);

export async function getWishlistIds(owner: Owner | null): Promise<string[]> {
  if (!owner) return [];
  const rows = await db
    .select({ productId: wishlistItems.productId })
    .from(wishlistItems)
    .where(wishWhere(owner))
    .orderBy(asc(wishlistItems.createdAt));
  return rows.map((r) => r.productId);
}

export async function getWishlist(owner: Owner | null): Promise<ProductSummary[]> {
  const ids = await getWishlistIds(owner);
  return getProductsByIds(ids.reverse());
}

/** Returns true if the product is now saved, false if it was removed. */
export async function toggleWishlist(owner: Owner, productId: string): Promise<boolean> {
  const [existing] = await db
    .select({ id: wishlistItems.id })
    .from(wishlistItems)
    .where(and(wishWhere(owner), eq(wishlistItems.productId, productId)));
  if (existing) {
    await db.delete(wishlistItems).where(inArray(wishlistItems.id, [existing.id]));
    return false;
  }
  const [product] = await db.select({ id: products.id }).from(products).where(eq(products.id, productId));
  if (!product) return false;
  await db
    .insert(wishlistItems)
    .values(owner.userId ? { userId: owner.userId, productId } : { guestId: owner.guestId, productId })
    .onConflictDoNothing();
  return true;
}
