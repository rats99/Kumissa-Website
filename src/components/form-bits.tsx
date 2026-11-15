"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/lib/format";

export function SubmitButton({ children, pendingLabel, className = "btn btn-primary", ...props }: ComponentProps<"button"> & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || props.disabled} aria-busy={pending} className={className} {...props}>
      {pending ? (pendingLabel ?? "Please wait…") : children}
    </button>
  );
}

export function Field({
  label,
  name,
  error,
  hint,
  className,
  children,
  ...props
}: Omit<ComponentProps<"input">, "children"> & { label: string; name: string; error?: string; hint?: string; children?: ReactNode }) {
  const id = props.id ?? `f-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">
        {label}
        {!props.required && props.type !== "hidden" && <span className="ml-1 font-normal normal-case tracking-normal text-stone/80">(optional)</span>}
      </label>
      {children ?? (
        <input
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className="field"
          {...props}
        />
      )}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[0.8125rem] text-stone">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormMessage({ state }: { state: { ok: boolean; message: string } | null }) {
  if (!state?.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cx("border-l-2 py-2 pl-4 text-sm", state.ok ? "border-indigo-600 text-indigo-800" : "border-clay-600 text-clay-700")}
    >
      {state.message}
    </p>
  );
}
