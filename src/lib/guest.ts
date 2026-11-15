import "server-only";
import { cookies } from "next/headers";
import { getCurrentUser } from "./auth";

const GUEST_COOKIE = "kumissa_guest";

/** Who owns the current cart/wishlist: a signed-in user or an anonymous visitor. */
export type Owner = { userId: string; guestId?: undefined } | { guestId: string; userId?: undefined };

export async function getGuestId(): Promise<string | null> {
  const value = (await cookies()).get(GUEST_COOKIE)?.value;
  return value && /^[0-9a-f-]{36}$/.test(value) ? value : null;
}

/** Read-only: returns null if the visitor has no cart/wishlist identity yet. */
export async function getOwner(): Promise<Owner | null> {
  const user = await getCurrentUser();
  if (user) return { userId: user.id };
  const guestId = await getGuestId();
  return guestId ? { guestId } : null;
}

/** For server actions: creates the guest cookie on first use. */
export async function ensureOwner(): Promise<Owner> {
  const existing = await getOwner();
  if (existing) return existing;
  const guestId = crypto.randomUUID();
  (await cookies()).set(GUEST_COOKIE, guestId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
  return { guestId };
}
