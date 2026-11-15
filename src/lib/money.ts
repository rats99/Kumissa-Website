export const CURRENCY = "GHS";

/** Format an amount held in pesewas, e.g. 250000 → "GH₵2,500". */
export function formatMoney(pesewas: number): string {
  const cedis = pesewas / 100;
  const hasFraction = pesewas % 100 !== 0;
  return (
    "GH₵" +
    cedis.toLocaleString("en-GH", {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}

/** Parse an admin-entered price such as "2,500" or "2500.50" into pesewas. */
export function parseMoney(input: string): number | null {
  const cleaned = input.replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}
