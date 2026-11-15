"use client";

import { useActionState } from "react";
import { subscribeAction } from "@/app/actions/forms";
import { ArrowIcon } from "./icons";

export function NewsletterForm({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const [state, action, pending] = useActionState(subscribeAction, null);
  const dark = tone === "dark";
  if (state?.ok) {
    return (
      <p role="status" className={dark ? "text-paper" : "text-ink"}>
        {state.message}
      </p>
    );
  }
  return (
    <form action={action} className="w-full max-w-md">
      <div className={`flex items-center border-b ${dark ? "border-paper/50 focus-within:border-paper" : "border-ink/50 focus-within:border-ink"}`}>
        <label htmlFor={`newsletter-${tone}`} className="sr-only">
          Email address
        </label>
        <input
          id={`newsletter-${tone}`}
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="Your email address"
          className={`h-12 w-full bg-transparent text-base outline-none ${dark ? "placeholder:text-paper/55" : "placeholder:text-stone"}`}
        />
        <button type="submit" disabled={pending} aria-label="Subscribe" className="flex h-12 w-12 shrink-0 items-center justify-center">
          <ArrowIcon />
        </button>
      </div>
      {state && !state.ok && (
        <p role="alert" className={`mt-2 text-sm ${dark ? "text-clay-200" : "text-clay-700"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
