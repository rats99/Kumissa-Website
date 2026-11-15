import type { Metadata } from "next";
import Link from "next/link";
import { ProductGrid } from "@/components/product-card";
import { getCurrentUser } from "@/lib/auth";
import { getWishlist } from "@/lib/cart";
import { getOwner } from "@/lib/guest";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default async function WishlistPage() {
  const [products, user] = await Promise.all([getWishlist(await getOwner()), getCurrentUser()]);
  return (
    <div className="container-page pb-24 pt-10 md:pt-16">
      <p className="eyebrow text-stone">Saved pieces</p>
      <h1 className="display mt-4 text-5xl md:text-7xl">Wishlist</h1>
      {products.length === 0 ? (
        <div className="mt-10 max-w-md">
          <p className="text-ink/75">Nothing saved yet. Tap the heart on any piece to keep it here while you decide.</p>
          <Link href="/shop" className="btn btn-primary mt-8">
            Shop the collection
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-5 max-w-xl text-ink/75">
            Saving a piece does not reserve it. Editions are small, so availability can change.
            {!user && (
              <>
                {" "}
                <Link href="/account/login?next=/wishlist" className="link">
                  Sign in
                </Link>{" "}
                to keep your wishlist across devices.
              </>
            )}
          </p>
          <div className="mt-10">
            <ProductGrid products={products} savedIds={products.map((p) => p.id)} />
          </div>
        </>
      )}
    </div>
  );
}
