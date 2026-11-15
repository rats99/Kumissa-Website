import Image from "next/image";
import type { ProductColour } from "@/db/schema";
import { defaultStyleForCategory, Plate, type Backdrop } from "./plate";

export type MediaProduct = {
  name: string;
  images: { url: string; alt: string }[];
  colours: ProductColour[];
  placeholderStyle: string | null;
  categorySlug: string;
};

const VIEWS = ["front", "detail", "swatch"] as const;

/** How many gallery frames a product has: its photos, or three illustrated plates. */
export function mediaCount(product: MediaProduct) {
  return product.images.length || VIEWS.length;
}

/**
 * One frame of a product's imagery. Shows the uploaded photograph when there
 * is one, otherwise the illustrated plate — so replacing placeholders is
 * simply a matter of uploading images in the admin.
 */
export function ProductMedia({
  product,
  index = 0,
  sizes,
  priority,
  backdrop,
  colourHex,
  label,
  className = "absolute inset-0 h-full w-full object-cover",
}: {
  product: MediaProduct;
  index?: number;
  sizes: string;
  priority?: boolean;
  backdrop?: Backdrop;
  colourHex?: string;
  label?: string;
  className?: string;
}) {
  const image = product.images[index];
  if (image) {
    return (
      <Image
        src={image.url}
        alt={image.alt || product.name}
        fill
        sizes={sizes}
        priority={priority}
        quality={85}
        className={className}
      />
    );
  }
  if (product.images.length > 0) return null;
  const view = VIEWS[index % VIEWS.length];
  return (
    <Plate
      style={product.placeholderStyle ?? defaultStyleForCategory(product.categorySlug)}
      colour={colourHex ?? product.colours[0]?.hex}
      backdrop={backdrop}
      view={view}
      label={label}
      className={className}
      title={`${product.name} — ${view === "front" ? "illustration" : view === "detail" ? "detail illustration" : "fabric colour"}; photography to follow`}
    />
  );
}
