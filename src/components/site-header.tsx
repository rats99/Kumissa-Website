import { getCurrentUser } from "@/lib/auth";
import { getCategories } from "@/lib/products";
import { HeaderClient } from "./header-client";

export async function SiteHeader() {
  const [categories, user] = await Promise.all([getCategories(), getCurrentUser()]);
  return (
    <>
      <p className="eyebrow bg-indigo-900 px-4 py-2.5 text-center text-[0.625rem] text-paper/90 sm:text-[0.6875rem]">
        Made in Accra from deadstock fabric <span className="mx-2 text-clay-400">·</span> Limited editions
        <span className="hidden sm:inline">
          <span className="mx-2 text-clay-400">·</span> DHL Express worldwide
        </span>
      </p>
      <HeaderClient
        categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
        signedIn={!!user}
        isAdmin={user?.role === "admin"}
      />
    </>
  );
}
