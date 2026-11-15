"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { requestDesignAction } from "@/app/actions/forms";
import { Field, FormMessage, SubmitButton } from "./form-bits";
import { CloseIcon } from "./icons";

/**
 * Shown when a piece has sold out. Lets a customer register interest in the
 * design in a different fabric — without implying the original can be restocked.
 */
export function RequestDesign({ productId, productName, defaultName, defaultEmail }: { productId: string; productName: string; defaultName?: string; defaultEmail?: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(requestDesignAction, null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <section aria-labelledby="request-title" className="border border-line bg-paper p-6">
      <h2 id="request-title" className="font-display text-2xl">
        Love the design?
      </h2>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink/80">
        This piece was created using limited deadstock fabric and is currently unavailable. If you would like to request the design in another
        fabric, contact Kumissa.
      </p>
      <button type="button" className="btn btn-clay mt-5 w-full" onClick={() => setOpen(true)}>
        Request this design
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        aria-labelledby="request-dialog-title"
        className="m-auto w-[min(34rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-paper p-0 text-ink backdrop:bg-indigo-900/50 open:animate-fade-in"
      >
        <div className="p-6 sm:p-9">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="eyebrow text-clay-700">Request this design</p>
              <h3 id="request-dialog-title" className="mt-2 font-display text-3xl leading-tight">
                {productName}
              </h3>
            </div>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="-m-2 p-2">
              <CloseIcon />
            </button>
          </div>

          {state?.ok ? (
            <div className="mt-6">
              <FormMessage state={state} />
              <button type="button" className="btn btn-outline mt-6" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
          ) : (
            <form action={action} className="mt-6 space-y-5">
              <p className="text-[0.9375rem] leading-relaxed text-ink/80">
                The original fabric is finished, so we cannot remake this exact piece. Tell us you are interested and, if we find a cloth that
                suits the design, we will write to you first.
              </p>
              <input type="hidden" name="productId" value={productId} />
              <Field label="Design" name="design" value={productName} readOnly required tabIndex={-1} className="[&_input]:bg-sand/60 [&_input]:text-stone" />
              <Field label="Name" name="name" required autoComplete="name" defaultValue={defaultName} error={state?.errors?.name} />
              <Field label="Email" name="email" type="email" required autoComplete="email" defaultValue={defaultEmail} error={state?.errors?.email} />
              <Field label="Message" name="message" error={state?.errors?.message}>
                <textarea id="f-message" name="message" className="field" maxLength={2000} placeholder="Your size, a colour or fabric you have in mind…" />
              </Field>
              <FormMessage state={state} />
              <SubmitButton className="btn btn-primary w-full" pendingLabel="Sending…">
                Send request
              </SubmitButton>
            </form>
          )}
        </div>
      </dialog>
    </section>
  );
}
