import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopView, type ShopSearchParams } from "@/components/shop-view";
import { getCategoryBySlug } from "@/lib/products";

type Props = { params: Promise<{ category: string }>; searchParams: Promise<ShopSearchParams> };

const NEW = {
  name: "New arrivals",
  description: "The latest Kumissa editions, newly cut from deadstock fabric. Small runs — once they are gone, they are gone.",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category: slug } = await params;
  const category = slug === "new-arrivals" ? NEW : await getCategoryBySlug(slug);
  if (!category) return {};
  return {
    title: category.name,
    description: `${category.description} Limited editions by Kumissa, made in Accra.`,
    alternates: { canonical: `/shop/${slug}` },
    openGraph: { title: `${category.name} — Kumissa`, description: category.description },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { category: slug } = await params;
  if (slug === "new-arrivals") {
    return <ShopView title={NEW.name} intro={NEW.description} onlyNew searchParams={await searchParams} />;
  }
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();
  return <ShopView title={category.name} intro={category.description} categorySlug={category.slug} searchParams={await searchParams} />;
}
