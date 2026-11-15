"use client";

import { useActionState } from "react";
import { contactAction } from "@/app/actions/forms";
import { Field, FormMessage, SubmitButton } from "./form-bits";

export function ContactForm() {
  const [state, action] = useActionState(contactAction, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2">
      <Field label="Name" name="name" required autoComplete="name" error={state?.errors?.name} />
      <Field label="Email" name="email" type="email" required autoComplete="email" error={state?.errors?.email} />
      <Field label="Subject" name="subject" className="sm:col-span-2" placeholder="Order enquiry, sizing, a design request…" />
      <Field label="Message" name="message" required error={state?.errors?.message} className="sm:col-span-2">
        <textarea id="f-message" name="message" required className="field" rows={6} maxLength={4000} />
      </Field>
      {state && !state.errors && (
        <div className="sm:col-span-2">
          <FormMessage state={state} />
        </div>
      )}
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Sending…">Send message</SubmitButton>
      </div>
    </form>
  );
}
