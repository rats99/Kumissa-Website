"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import type { ProductColour } from "@/db/schema";
import { cx } from "@/lib/format";
import { CloseIcon, FilterIcon } from "./icons";

export const PRICE_BANDS = [
  { value: "0-1000", label: "Under GH₵1,000" },
  { value: "1000-2000", label: "GH₵1,000 – 2,000" },
  { value: "2000-", label: "GH₵2,000 and over" },
];

type Props = {
  sizes: string[];
  colours: ProductColour[];
  sorts: Record<string, string>;
  resultCount: number;
};

export function ShopToolbar({ sizes, colours, sorts, resultCount }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const urlParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  // Reflect a choice immediately, while the filtered results load.
  const [optimistic, setOptimistic] = useOptimistic(urlParams.toString());
  const params = new URLSearchParams(optimistic);

  const selected = {
    size: params.getAll("size"),
    colour: params.getAll("colour"),
    price: params.get("price") ?? "",
    stock: params.get("stock") ?? "",
    sort: params.get("sort") ?? "newest",
    q: params.get("q") ?? "",
  };
  const activeCount = selected.size.length + selected.colour.length + (selected.price ? 1 : 0) + (selected.stock ? 1 : 0);

  const navigate = (next: URLSearchParams) =>
    startTransition(() => {
      const query = next.toString();
      setOptimistic(query);
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });

  const toggleMulti = (key: "size" | "colour", value: string) => {
    const next = new URLSearchParams(params);
    const values = next.getAll(key);
    next.delete(key);
    (values.includes(value) ? values.filter((v) => v !== value) : [...values, value]).forEach((v) => next.append(key, v));
    navigate(next);
  };
  const setSingle = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value && !(key === "sort" && value === "newest")) next.set(key, value);
    else next.delete(key);
    navigate(next);
  };
  const clearAll = () => {
    const next = new URLSearchParams();
    if (selected.q) next.set("q", selected.q);
    if (selected.sort !== "newest") next.set("sort", selected.sort);
    navigate(next);
  };

  const chips = [
    ...selected.size.map((v) => ({ label: `Size ${v}`, remove: () => toggleMulti("size", v) })),
    ...selected.colour.map((v) => ({ label: v, remove: () => toggleMulti("colour", v) })),
    ...(selected.price ? [{ label: PRICE_BANDS.find((b) => b.value === selected.price)?.label ?? "Price", remove: () => setSingle("price", "") }] : []),
    ...(selected.stock ? [{ label: "In stock only", remove: () => setSingle("stock", "") }] : []),
  ];

  return (
    <div className={cx("border-y border-line transition-opacity", pending && "opacity-60")} aria-busy={pending}>
      <div className="flex min-h-14 items-center justify-between gap-4">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="shop-filters" className="eyebrow flex h-11 items-center gap-2.5">
          <FilterIcon width={18} height={18} />
          {open ? "Hide filters" : "Filter"}
          {activeCount > 0 && <span className="text-clay-700">({activeCount})</span>}
        </button>
        <p className="eyebrow hidden text-stone sm:block" role="status">
          {resultCount} {resultCount === 1 ? "piece" : "pieces"}
        </p>
        <label className="eyebrow flex items-center gap-2">
          <span className="text-stone max-sm:sr-only">Sort</span>
          <select
            value={selected.sort}
            onChange={(e) => setSingle("sort", e.target.value)}
            className="eyebrow h-11 appearance-none bg-transparent pr-5 text-right outline-none focus-visible:outline-2"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' fill='none' stroke='%231a1a20' stroke-width='1.3'%3E%3Cpath d='m1 1 4 4 4-4'/%3E%3C/svg%3E\")",
              backgroundRepeat: "no-repeat",
              backgroundPosition: "right center",
            }}
          >
            {Object.entries(sorts).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {open && (
        <div id="shop-filters" className="grid animate-fade-in gap-x-10 gap-y-8 border-t border-line py-7 sm:grid-cols-2 lg:grid-cols-4">
          <fieldset>
            <legend className="eyebrow text-stone">Size</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {sizes.map((size) => {
                const on = selected.size.includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleMulti("size", size)}
                    className={cx("h-11 min-w-11 border px-3 text-sm transition-colors", on ? "border-ink bg-ink text-paper" : "border-line hover:border-ink")}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend className="eyebrow text-stone">Colour</legend>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1">
              {colours.map((colour) => {
                const on = selected.colour.includes(colour.name);
                return (
                  <button
                    key={colour.name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleMulti("colour", colour.name)}
                    className="flex min-h-9 items-center gap-2.5 text-left text-sm"
                  >
                    <span
                      className={cx("h-4 w-4 shrink-0 rounded-full border border-ink/20 ring-offset-2 ring-offset-bone", on && "ring-1 ring-ink")}
                      style={{ background: colour.hex }}
                    />
                    <span className={on ? "underline underline-offset-4" : ""}>{colour.name}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend className="eyebrow text-stone">Price</legend>
            <div className="mt-3 space-y-1">
              {PRICE_BANDS.map((band) => (
                <label key={band.value} className="flex min-h-9 items-center gap-3 text-sm">
                  <input
                    type="radio"
                    name="price"
                    checked={selected.price === band.value}
                    onChange={() => setSingle("price", band.value)}
                    onClick={() => selected.price === band.value && setSingle("price", "")}
                    className="h-4 w-4 accent-indigo-800"
                  />
                  {band.label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="eyebrow text-stone">Availability</legend>
            <label className="mt-3 flex min-h-9 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={selected.stock === "in"}
                onChange={(e) => setSingle("stock", e.target.checked ? "in" : "")}
                className="h-4 w-4 accent-indigo-800"
              />
              In stock only
            </label>
          </fieldset>
        </div>
      )}

      {chips.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2 border-t border-line py-3">
          {chips.map((chip) => (
            <li key={chip.label}>
              <button type="button" onClick={chip.remove} className="flex h-9 items-center gap-2 bg-sand px-3 text-[0.8125rem] hover:bg-clay-100" aria-label={`Remove filter: ${chip.label}`}>
                {chip.label}
                <CloseIcon width={12} height={12} />
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={clearAll} className="eyebrow link ml-2">
              Clear all
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
