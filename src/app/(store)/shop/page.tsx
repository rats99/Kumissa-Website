import type { Metadata } from "next";
import { ShopView, type ShopSearchParams } from "@/components/shop-view";

export async function generateMetadata({ searchParams }: { searchParams: Promise<ShopSearchParams> }): Promise<Metadata> {
  const { q } = await searchParams;
  const term = Array.isArray(q) ? q[0] : q;
  if (term) return { title: `Search: ${term.slice(0, 60)}`, robots: { index: false, follow: true } };
  return {
    title: "Shop all",
    description: "Shop every Kumissa piece: limited-edition dresses, tops, trousers, skirts, sets and outerwear cut from deadstock fabric.",
    alternates: { canonical: "/shop" },
  };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<ShopSearchParams> }) {
  return (
    <ShopView
      title="The collection"
      intro="Every piece currently in the studio. Each is cut from deadstock fabric in a small edition; the number remaining is shown on every design."
      searchParams={await searchParams}
    />
  );
}
