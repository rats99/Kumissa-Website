/** Small formatting helpers that are safe to use in both server and client code. */

export function availabilityLabel(available: number, editionSize: number): string {
  if (available <= 0) return "Sold out";
  if (available === 1) return "Last piece";
  if (available <= 3) return `Only ${available} left`;
  if (editionSize > 0) return `${available} of ${Math.max(editionSize, available)} remaining`;
  return `${available} available`;
}

export function formatDate(date: Date | number): string {
  return new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function formatDateTime(date: Date | number): string {
  return new Date(date).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
