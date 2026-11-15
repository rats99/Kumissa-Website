"use client";

import { useActionState } from "react";
import { quickStockAction, saveShippingMethodAction, setSiteImageAction, updateOrderStatusAction } from "@/app/actions/admin";
import type { OrderStatus } from "@/db/schema";
import { useEffect, useRef, useState } from "react";
import { Field, FormMessage, SubmitButton } from "./form-bits";

/** Edit a product's pieces per size straight from the product list. */
export function QuickStockForm({ id, name, sizeStock }: { id: string; name: string; sizeStock: { size: string; quantity: number }[] }) {
  const [state, action, pending] = useActionState(quickStockAction, null);
  const [rows, setRows] = useState(sizeStock.map((r) => ({ size: r.size, quantity: String(r.quantity) })));
  const total = rows.reduce((sum, r) => sum + (Number.parseInt(r.quantity, 10) || 0), 0);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="sizeStock" value={JSON.stringify(rows.map((r) => ({ size: r.size, quantity: Number.parseInt(r.quantity, 10) || 0 })))} />
      <div className="flex flex-wrap items-end gap-1.5">
        {rows.map((row, i) => (
          <label key={row.size} className="block text-center">
            <span className="eyebrow block pb-1 text-[0.625rem] text-stone">{row.size}</span>
            <input
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={row.quantity}
              aria-label={`${name} — size ${row.size}`}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setRows((list) => list.map((r, j) => (j === i ? { ...r, quantity: e.target.value } : r)))}
              className="h-10 w-12 border border-line bg-paper px-1 text-center text-base focus:border-indigo-600 focus:outline-none"
            />
          </label>
        ))}
        <button type="submit" disabled={pending} aria-label={`Save quantities for ${name}`} className="eyebrow h-10 border border-line px-3 hover:border-ink disabled:opacity-50">
          {pending ? "…" : "Save"}
        </button>
      </div>
      <p className="mt-1.5 text-xs text-stone">
        Total <strong className="font-medium text-ink">{total}</strong>
        {state && (
          <span role="status" className={`ml-2 ${state.ok ? "text-indigo-600" : "text-clay-700"}`}>
            {state.message}
          </span>
        )}
      </p>
    </form>
  );
}

export function OrderStatusForm({ id, options, labels, trackingNumber, paid }: { id: string; options: OrderStatus[]; labels: Record<string, string>; trackingNumber: string; paid: boolean }) {
  const [state, action] = useActionState(updateOrderStatusAction, null);
  const [status, setStatus] = useState<string>(options[0] ?? "");
  // After an update the order has a new set of possible next steps.
  const optionKey = options.join(",");
  useEffect(() => setStatus(optionKey.split(",")[0] ?? ""), [optionKey]);
  if (options.length === 0) {
    return (
      <div className="space-y-3">
        <FormMessage state={state} />
        <p className="text-sm text-stone">This order is closed; its status can no longer be changed.</p>
      </div>
    );
  }
  const closing = status === "cancelled" || status === "refunded";
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Move order to" name="status" required>
        <select id="f-status" name="status" className="field" value={status} onChange={(e) => setStatus(e.target.value)}>
          {options.map((o) => (
            <option key={o} value={o}>
              {labels[o]}
            </option>
          ))}
        </select>
      </Field>
      {(status === "shipped" || status === "processing") && (
        <Field label="Tracking number" name="trackingNumber" defaultValue={trackingNumber} hint={status === "shipped" ? "Included in the customer's shipping email." : undefined} />
      )}
      {closing && paid && (
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="restock" value="1" defaultChecked className="mt-1 h-4 w-4 accent-indigo-800" />
          <span>
            Return the pieces to stock
            <span className="block text-stone">Untick if the items are not coming back (e.g. damaged).</span>
          </span>
        </label>
      )}
      {status === "refunded" && (
        <p className="border-l-2 border-clay-600 pl-3 text-sm text-clay-700">This records the refund here. Issue the money itself from your Paystack dashboard.</p>
      )}
      <Field label="Internal note" name="note" />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full" pendingLabel="Updating…">
        Update order
      </SubmitButton>
    </form>
  );
}

export function ShippingMethodForm({ method }: { method: { id: string; name: string; description: string; eta: string; price: string; isActive: boolean; zoneLabel: string } }) {
  const [state, action] = useActionState(saveShippingMethodAction, null);
  return (
    <form action={action} className="grid gap-4 border border-line bg-bone/40 p-5 md:grid-cols-[1.4fr_0.7fr_1fr_auto] md:items-end">
      <input type="hidden" name="id" value={method.id} />
      <div className="md:col-span-4">
        <p className="eyebrow text-clay-700">{method.zoneLabel}</p>
      </div>
      <Field id={`ship-${method.id}-name`} label="Name" name="name" required defaultValue={method.name} />
      <Field id={`ship-${method.id}-price`} label="Price (GH₵)" name="price" required inputMode="decimal" defaultValue={method.price} />
      <Field id={`ship-${method.id}-eta`} label="Delivery time" name="eta" defaultValue={method.eta} />
      <label className="flex h-12 items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" value="1" defaultChecked={method.isActive} className="h-4 w-4 accent-indigo-800" />
        Offered
      </label>
      <Field id={`ship-${method.id}-description`} label="Note shown to customers" name="description" defaultValue={method.description} className="md:col-span-3" />
      <div className="flex items-center gap-3">
        <SubmitButton className="btn btn-outline btn-sm" pendingLabel="Saving…">
          Save
        </SubmitButton>
        {state && (
          <span role="status" className={`text-sm ${state.ok ? "text-indigo-600" : "text-clay-700"}`}>
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}

export function SiteImageForm({ slot, current }: { slot: string; current: { url: string; alt: string } | null }) {
  const [state, action] = useActionState(setSiteImageAction, null);
  const [url, setUrl] = useState(current?.url ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch("/admin/upload", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Upload failed.");
      setUrl(result.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="slot" value={slot} />
      <input type="hidden" name="url" value={url} />
      <div className="relative aspect-[4/5] w-full overflow-hidden border border-line bg-sand">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : (
          <p className="flex h-full items-center justify-center px-4 text-center text-sm text-stone">Using illustrated placeholder</p>
        )}
      </div>
      <label htmlFor={`upload-${slot}`} className="btn btn-outline btn-sm w-full">
        {busy ? "Uploading…" : url ? "Replace image" : "Upload image"}
      </label>
      <input ref={input} id={`upload-${slot}`} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
      <Field id={`alt-${slot}`} label="Alt text" name="alt" defaultValue={current?.alt ?? ""} hint="Describe the image for screen readers and search engines." />
      {error && <p className="field-error">{error}</p>}
      <div className="flex items-center gap-3">
        <SubmitButton className="btn btn-primary btn-sm" disabled={!url || busy} pendingLabel="Saving…">
          Save
        </SubmitButton>
        {state && (
          <span role="status" className={`text-sm ${state.ok ? "text-indigo-600" : "text-clay-700"}`}>
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
