"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { deleteProductAction, saveProductAction } from "@/app/actions/admin";
import type { ProductColour } from "@/db/schema";
import { Field, FormMessage, SubmitButton } from "./form-bits";
import { CloseIcon } from "./icons";
import { Plate } from "./plate";

type Image = { url: string; alt: string };

export type ProductFormValues = {
  id?: string;
  name: string;
  sku: string;
  description: string;
  price: string;
  categoryId: string;
  /** Pieces on hand in each size, in display order. */
  sizeStock: { size: string; quantity: number }[];
  colours: ProductColour[];
  fabric: string;
  care: string;
  details: string;
  editionSize: number | null;
  placeholderStyle: string;
  images: Image[];
  isActive: boolean;
  isFeatured: boolean;
  isNew: boolean;
  showIllustration: boolean;
};

const SIZE_PRESETS = [
  { label: "XS – XL", sizes: ["XS", "S", "M", "L", "XL"] },
  { label: "UK 6 – 16", sizes: ["UK 6", "UK 8", "UK 10", "UK 12", "UK 14", "UK 16"] },
  { label: "One size", sizes: ["One size"] },
];

type SizeRow = { size: string; quantity: string };

export function ProductForm({
  product,
  categories,
  placeholderStyles,
}: {
  product: ProductFormValues;
  categories: { id: string; name: string }[];
  placeholderStyles: string[];
}) {
  const [state, action] = useActionState(saveProductAction, null);
  const e = state?.errors ?? {};
  const [sizeRows, setSizeRows] = useState<SizeRow[]>(product.sizeStock.map((r) => ({ size: r.size, quantity: String(r.quantity) })));
  const total = sizeRows.reduce((sum, r) => sum + (Number.parseInt(r.quantity, 10) || 0), 0);
  const sizeStockJson = JSON.stringify(
    sizeRows.filter((r) => r.size.trim()).map((r) => ({ size: r.size.trim(), quantity: Number.parseInt(r.quantity, 10) || 0 })),
  );
  // Switching size scheme keeps any quantities already typed for sizes that stay.
  const applyPreset = (sizes: string[]) =>
    setSizeRows((rows) => sizes.map((size) => ({ size, quantity: rows.find((r) => r.size === size)?.quantity ?? "0" })));
  const [colours, setColours] = useState<ProductColour[]>(product.colours.length ? product.colours : [{ name: "", hex: "#b9562f" }]);
  const [images, setImages] = useState<Image[]>(product.images);
  const [style, setStyle] = useState(product.placeholderStyle);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploadError(null);
    for (const file of Array.from(files)) {
      setUploading((n) => n + 1);
      try {
        const body = new FormData();
        body.set("file", file);
        const response = await fetch("/admin/upload", { method: "POST", body });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Upload failed.");
        setImages((list) => [...list, { url: result.url, alt: "" }]);
      } catch (error) {
        setUploadError(`${file.name}: ${error instanceof Error ? error.message : "Upload failed."}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileInput.current) fileInput.current.value = "";
  }

  const move = (index: number, by: number) =>
    setImages((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(index + by, 0, item);
      return next;
    });

  return (
    <div>
      <form action={action} className="grid gap-10 xl:grid-cols-[1fr_22rem]">
        {product.id && <input type="hidden" name="id" value={product.id} />}
        <input type="hidden" name="colours" value={JSON.stringify(colours.filter((c) => c.name.trim()))} />
        <input type="hidden" name="images" value={JSON.stringify(images)} />
        <input type="hidden" name="sizeStock" value={sizeStockJson} />

        <div className="space-y-10">
          <section className="space-y-5">
            <h2 className="eyebrow border-b border-line pb-3 text-stone">Product</h2>
            <Field label="Product name" name="name" required defaultValue={product.name} error={e.name} placeholder="Example Dress" />
            <Field label="Description" name="description" required error={e.description}>
              <textarea id="f-description" name="description" required className="field" defaultValue={product.description} rows={4} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Price (GH₵)" name="price" required inputMode="decimal" defaultValue={product.price} error={e.price} placeholder="2500" />
              <Field label="Category" name="categoryId" required error={e.categoryId}>
                <select id="f-categoryId" name="categoryId" className="field" defaultValue={product.categoryId} required>
                  <option value="" disabled>
                    Choose…
                  </option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="SKU" name="sku" required defaultValue={product.sku} error={e.sku} placeholder="KMS-DR-006" />
            </div>
          </section>

          <section className="space-y-5">
            <h2 className="eyebrow border-b border-line pb-3 text-stone">Sizes & inventory</h2>
            <p className="text-[0.9375rem] text-stone">
              Enter how many pieces you have in each size. The total is worked out for you and goes down automatically with each paid order; a size
              at 0 shows as sold out, and when every size is at 0 the product shows as Out of Stock.
            </p>
            <fieldset>
              <legend className="sr-only">Quantity per size</legend>
              <div className="flex flex-wrap gap-2 pb-4">
                <span className="self-center text-sm text-stone">Quick set-up:</span>
                {SIZE_PRESETS.map((preset) => (
                  <button key={preset.label} type="button" onClick={() => applyPreset(preset.sizes)} className="border border-line px-3 py-1.5 text-sm hover:border-ink">
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="max-w-md border border-line bg-bone/40">
                <div className="eyebrow grid grid-cols-[1fr_7rem_3rem] gap-3 border-b border-line px-4 py-2.5 text-stone">
                  <span>Size</span>
                  <span>Available</span>
                  <span className="sr-only">Remove</span>
                </div>
                {sizeRows.map((row, i) => (
                  <div key={i} className="grid grid-cols-[1fr_7rem_3rem] items-center gap-3 border-b border-line px-4 py-2">
                    <input
                      aria-label={`Size ${i + 1} name`}
                      className="field !min-h-11 !py-1.5"
                      value={row.size}
                      maxLength={20}
                      placeholder="e.g. M"
                      onChange={(ev) => setSizeRows((rows) => rows.map((r, j) => (j === i ? { ...r, size: ev.target.value } : r)))}
                    />
                    <input
                      aria-label={`Quantity for size ${row.size || i + 1}`}
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      className="field !min-h-11 !py-1.5"
                      value={row.quantity}
                      onFocus={(ev) => ev.target.select()}
                      onChange={(ev) => setSizeRows((rows) => rows.map((r, j) => (j === i ? { ...r, quantity: ev.target.value } : r)))}
                    />
                    <button
                      type="button"
                      aria-label={`Remove size ${row.size || i + 1}`}
                      disabled={sizeRows.length === 1}
                      onClick={() => setSizeRows((rows) => rows.filter((_, j) => j !== i))}
                      className="flex h-11 w-11 items-center justify-center text-stone hover:text-clay-700 disabled:opacity-30"
                    >
                      <CloseIcon width={14} height={14} />
                    </button>
                  </div>
                ))}
                <div className="grid grid-cols-[1fr_7rem_3rem] items-center gap-3 px-4 py-3">
                  <span className="font-medium">Total available</span>
                  <output className="pl-3.5 font-display text-2xl" data-testid="stock-total" aria-live="polite">
                    {total}
                  </output>
                </div>
              </div>
              {e.sizeStock && <p className="field-error">{e.sizeStock}</p>}
              <button type="button" onClick={() => setSizeRows((rows) => [...rows, { size: "", quantity: "0" }])} className="eyebrow link mt-3">
                Add another size
              </button>
            </fieldset>
            <Field
              label="Edition size"
              name="editionSize"
              type="number"
              min={0}
              step={1}
              defaultValue={product.editionSize ?? ""}
              error={e.editionSize}
              className="max-w-md"
              hint="Total pieces the fabric allowed (“Edition of 12”). Leave empty to use the total available."
            />
          </section>

          <section className="space-y-5">
            <h2 className="eyebrow border-b border-line pb-3 text-stone">Colours</h2>
            <fieldset>
              <legend className="field-label">Colours</legend>
              <div className="space-y-2">
                {colours.map((colour, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={`Colour ${i + 1} swatch`}
                      value={colour.hex}
                      onChange={(ev) => setColours((list) => list.map((c, j) => (j === i ? { ...c, hex: ev.target.value } : c)))}
                      className="h-12 w-12 shrink-0 cursor-pointer border border-line bg-paper p-1"
                    />
                    <input
                      aria-label={`Colour ${i + 1} name`}
                      className="field"
                      placeholder="Terracotta"
                      value={colour.name}
                      maxLength={40}
                      onChange={(ev) => setColours((list) => list.map((c, j) => (j === i ? { ...c, name: ev.target.value } : c)))}
                    />
                    {colours.length > 1 && (
                      <button type="button" aria-label={`Remove colour ${i + 1}`} onClick={() => setColours((list) => list.filter((_, j) => j !== i))} className="flex h-12 w-12 shrink-0 items-center justify-center border border-line hover:border-ink">
                        <CloseIcon width={14} height={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {e.colours && <p className="field-error">{e.colours}</p>}
              <button type="button" onClick={() => setColours((list) => [...list, { name: "", hex: "#2f4fa3" }])} className="eyebrow link mt-3">
                Add another colour
              </button>
            </fieldset>
          </section>

          <section className="space-y-5">
            <h2 className="eyebrow border-b border-line pb-3 text-stone">Fabric & details</h2>
            <Field label="Fabric" name="fabric" defaultValue={product.fabric} placeholder="Deadstock cotton — 100% cotton" />
            <Field label="Care instructions" name="care">
              <textarea id="f-care" name="care" className="field !min-h-20" defaultValue={product.care} />
            </Field>
            <Field label="Details & fit" name="details" hint="One point per line. Shown as a list on the product page.">
              <textarea id="f-details" name="details" className="field" rows={5} defaultValue={product.details} />
            </Field>
          </section>

          <section className="space-y-5">
            <h2 className="eyebrow border-b border-line pb-3 text-stone">Images</h2>
            <p className="text-[0.9375rem] text-stone">
              Portrait images, ideally 4:5 and at least 1600px tall. The first image is used on product cards. Until an image is uploaded, the
              storefront shows an illustrated placeholder.
            </p>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="showIllustration" value="1" defaultChecked={product.showIllustration} className="mt-1 h-4 w-4 accent-indigo-800" />
              <span>
                <span className="block font-medium">Show the illustration as well as photographs</span>
                <span className="block text-sm text-stone">Adds the drawn garment and its fabric swatch to the gallery, after the photographs.</span>
              </span>
            </label>
            {images.length > 0 && (
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {images.map((image, i) => (
                  <li key={image.url} className="border border-line bg-bone/50 p-2">
                    <div className="relative aspect-[4/5] overflow-hidden bg-sand">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image.url} alt="" className="h-full w-full object-cover" />
                      {i === 0 && <span className="eyebrow absolute left-2 top-2 bg-paper px-2 py-1">Main</span>}
                    </div>
                    <input
                      aria-label={`Alt text for image ${i + 1}`}
                      placeholder="Describe the image (alt text)"
                      className="field mt-2 !min-h-10 !py-1.5 !text-sm"
                      value={image.alt}
                      maxLength={200}
                      onChange={(ev) => setImages((list) => list.map((im, j) => (j === i ? { ...im, alt: ev.target.value } : im)))}
                    />
                    <div className="mt-2 flex justify-between text-sm">
                      <span className="flex gap-3">
                        <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="disabled:opacity-30" aria-label={`Move image ${i + 1} earlier`}>
                          ← Earlier
                        </button>
                        <button type="button" disabled={i === images.length - 1} onClick={() => move(i, 1)} className="disabled:opacity-30" aria-label={`Move image ${i + 1} later`}>
                          Later →
                        </button>
                      </span>
                      <button type="button" onClick={() => setImages((list) => list.filter((_, j) => j !== i))} className="text-clay-700" aria-label={`Remove image ${i + 1}`}>
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div>
              <label htmlFor="image-upload" className="btn btn-outline btn-sm">
                {uploading > 0 ? "Uploading…" : "Upload images"}
              </label>
              <input ref={fileInput} id="image-upload" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="sr-only" onChange={(ev) => upload(ev.target.files)} />
              {uploadError && (
                <p role="alert" className="field-error">
                  {uploadError}
                </p>
              )}
              {e.images && <p className="field-error">{e.images}</p>}
            </div>
            {(
              <div className="flex items-start gap-4 border border-line bg-bone/50 p-4">
                <div className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden">
                  <Plate style={style || "dress-slip"} colour={colours[0]?.hex} className="absolute inset-0 h-full w-full" />
                </div>
                <Field label="Placeholder illustration" name="placeholderStyle" hint="The drawn garment used when there are no photographs, or alongside them if ticked above." className="flex-1">
                  <select id="f-placeholderStyle" name="placeholderStyle" className="field" value={style} onChange={(ev) => setStyle(ev.target.value)}>
                    <option value="">Automatic (by category)</option>
                    {placeholderStyles.map((s) => (
                      <option key={s} value={s}>
                        {s.replace("-", " — ")}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <div className="space-y-4 border border-line bg-bone/50 p-5 xl:sticky xl:top-8">
            <h2 className="eyebrow text-stone">Visibility</h2>
            {[
              { name: "isActive", label: "Active", hint: "Visible and purchasable on the storefront.", checked: product.isActive },
              { name: "isNew", label: "New arrival", hint: "Shown under New Arrivals with a “New” label.", checked: product.isNew },
              { name: "isFeatured", label: "Featured", hint: "Eligible for the homepage hero and edit.", checked: product.isFeatured },
            ].map((option) => (
              <label key={option.name} className="flex items-start gap-3">
                <input type="checkbox" name={option.name} value="1" defaultChecked={option.checked} className="mt-1 h-4 w-4 accent-indigo-800" />
                <span>
                  <span className="block font-medium">{option.label}</span>
                  <span className="block text-sm text-stone">{option.hint}</span>
                </span>
              </label>
            ))}
            <div className="space-y-3 border-t border-line pt-5">
              <FormMessage state={state} />
              <SubmitButton className="btn btn-primary w-full" disabled={uploading > 0} pendingLabel="Saving…">
                {product.id ? "Save changes" : "Create product"}
              </SubmitButton>
              <Link href="/admin/products" className="btn btn-outline w-full">
                Cancel
              </Link>
            </div>
          </div>
        </aside>
      </form>

      {product.id && (
        <form
          action={deleteProductAction}
          className="mt-14 flex flex-wrap items-center justify-between gap-4 border border-clay-200 bg-clay-50 p-5"
          onSubmit={(ev) => {
            if (!window.confirm(`Delete “${product.name}” permanently? Past orders keep their record of it.`)) ev.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={product.id} />
          <p className="max-w-xl text-[0.9375rem] text-clay-700">
            Deleting removes the product and its images from the storefront for good. To hide it temporarily, untick “Active” instead.
          </p>
          <button type="submit" className="btn btn-sm border-clay-600 text-clay-700 hover:bg-clay-600 hover:text-paper">
            Delete product
          </button>
        </form>
      )}
    </div>
  );
}
