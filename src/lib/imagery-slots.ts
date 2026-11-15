/**
 * Editorial image slots. Each can be filled in Admin → Imagery; until then the
 * page shows an illustrated plate in the same proportions.
 */
export const IMAGE_SLOTS = [
  { key: "home-hero", label: "Homepage — hero", guidance: "Portrait, 4:5 or taller. Campaign image; the subject should sit centre-right." },
  { key: "home-hero-inset", label: "Homepage — hero inset", guidance: "Portrait, 4:5. A detail or second look that overlaps the hero." },
  { key: "home-approach", label: "Homepage — deadstock story", guidance: "Portrait, 4:5. Fabric rolls, cutting table or a close texture." },
  { key: "home-story", label: "Homepage — brand story", guidance: "Portrait, 4:5. Studio or portrait." },
  { key: "about-hero", label: "About — opening image", guidance: "Landscape, 16:9 or wider." },
  { key: "about-fabric", label: "About — fabric", guidance: "Portrait, 4:5. Deadstock rolls or swatches." },
  { key: "about-studio", label: "About — studio", guidance: "Portrait, 4:5. Making, hands, the workroom." },
] as const;

export type ImageSlot = (typeof IMAGE_SLOTS)[number]["key"];
