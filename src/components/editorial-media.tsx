import Image from "next/image";
import { cache, type ReactNode } from "react";
import { db } from "@/db";
import { siteImages } from "@/db/schema";
import type { ImageSlot } from "@/lib/imagery-slots";

const getSiteImages = cache(async () => {
  const rows = await db.select().from(siteImages);
  return new Map(rows.map((r) => [r.slot, r]));
});

/** Shows the uploaded image for a slot, or the given illustrated fallback. */
export async function EditorialMedia({
  slot,
  sizes,
  priority,
  fallback,
}: {
  slot: ImageSlot;
  sizes: string;
  priority?: boolean;
  fallback: ReactNode;
}) {
  const image = (await getSiteImages()).get(slot);
  if (!image) return <>{fallback}</>;
  return <Image src={image.url} alt={image.alt} fill sizes={sizes} priority={priority} quality={85} className="h-full w-full object-cover object-top" />;
}
