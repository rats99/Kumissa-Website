import Image from "next/image";
import type { ProductColour } from "@/db/schema";
import { defaultStyleForCategory, Plate, type Backdrop } from "./plate";

export type MediaProduct = {
  name: string;
  images: { url: string; alt: string }[];
  colours: ProductColour[];
  placeholderStyle: string | null;
  showIllustration?: boolean;
  categorySlug: string;
};

type View = "front" | "detail" | "swatch";

/** Illustrated frames shown after any photographs. */
function plateViews(product: MediaProduct): View[] {
  if (product.images.length === 0) return ["front", "detail", "swatch"];
  return product.showIllustration ? ["front", "swatch"] : [];
}

/** How many gallery frames a product has: its photographs, then its illustrations. */
export function mediaCount(product: MediaProduct) {
  return product.images.length + plateViews(product).length;
}

/** Whether a given frame is an illustration rather than a photograph. */
export function isIllustration(product: MediaProduct, index: number) {
  return index >= product.images.length;
}

/**
 * One frame of a product's imagery: uploaded photographs first, then the
 * illustrated plates. A product with no photographs shows plates only, so
 * replacing placeholders is simply a matter of uploading images in the admin.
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
  const view = plateViews(product)[index - product.images.length];
  if (!view) return null;
  return (
    <Plate
      style={product.placeholderStyle ?? defaultStyleForCategory(product.categorySlug)}
      colour={colourHex ?? product.colours[0]?.hex}
      backdrop={backdrop}
      view={view}
      label={label}
      className={className}
      title={`${product.name} — ${view === "front" ? "illustration" : view === "detail" ? "detail illustration" : "fabric colour"}`}
    />
  );
}
