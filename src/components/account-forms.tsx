"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  changePasswordAction,
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
  saveAddressAction,
  updateDetailsAction,
} from "@/app/actions/account";
import { Field, FormMessage, SubmitButton } from "./form-bits";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-5">
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <Field label="Password" name="password" type="password" required autoComplete="current-password" />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full" pendingLabel="Signing in…">
        Sign in
      </SubmitButton>
      <p className="text-center text-sm">
        <Link href="/account/forgot" className="link-quiet text-stone hover:text-ink">
          Forgotten your password?
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, action] = useActionState(registerAction, null);
  return (
    <form action={action} className="space-y-5">
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Full name" name="name" required autoComplete="name" error={state?.errors?.name} />
      <Field label="Email" name="email" type="email" required autoComplete="email" error={state?.errors?.email} />
      <Field label="Password" name="password" type="password" required autoComplete="new-password" minLength={10} hint="At least 10 characters." error={state?.errors?.password} />
      {state && !state.errors && <FormMessage state={state} />}
      <SubmitButton className="btn btn-primary w-full" pendingLabel="Creating account…">
        Create account
      </SubmitButton>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(forgotPasswordAction, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-5">
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, null);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="token" value={token} />
      <Field label="New password" name="password" type="password" required autoComplete="new-password" minLength={10} hint="At least 10 characters." error={state?.errors?.password} />
      {state && !state.errors && <FormMessage state={state} />}
      <SubmitButton className="btn btn-primary w-full">Set new password</SubmitButton>
    </form>
  );
}

export function DetailsForm({ name, email, phone }: { name: string; email: string; phone: string }) {
  const [state, action] = useActionState(updateDetailsAction, null);
  return (
    <form action={action} className="space-y-5">
      <Field label="Full name" name="name" required autoComplete="name" defaultValue={name} error={state?.errors?.name} />
      <Field label="Email" name="emailDisplay" value={email} readOnly required hint="To change your email address, please contact us." className="[&_input]:bg-sand/60 [&_input]:text-stone" />
      <Field label="Phone" name="phone" type="tel" autoComplete="tel" defaultValue={phone} error={state?.errors?.phone} />
      {state && !state.errors && <FormMessage state={state} />}
      <SubmitButton>Save details</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePasswordAction, null);
  return (
    <form action={action} className="space-y-5" key={state?.ok ? "done" : "form"}>
      <Field label="Current password" name="current" type="password" required autoComplete="current-password" error={state?.errors?.current} />
      <Field label="New password" name="password" type="password" required autoComplete="new-password" minLength={10} hint="At least 10 characters." error={state?.errors?.password} />
      {state && !state.errors && <FormMessage state={state} />}
      <SubmitButton className="btn btn-outline">Change password</SubmitButton>
    </form>
  );
}

type AddressValues = { id?: string; fullName?: string; phone?: string; line1?: string; line2?: string | null; city?: string; region?: string | null; postalCode?: string | null; country?: string; isDefault?: boolean };

export function AddressForm({ address, countries, cancelHref }: { address?: AddressValues; countries: { code: string; name: string }[]; cancelHref: string }) {
  const [state, action] = useActionState(saveAddressAction, null);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2">
      {address?.id && <input type="hidden" name="id" value={address.id} />}
      <Field label="Full name" name="fullName" required autoComplete="name" defaultValue={address?.fullName} error={e.fullName} />
      <Field label="Phone" name="phone" type="tel" required autoComplete="tel" defaultValue={address?.phone} error={e.phone} />
      <Field label="Country" name="country" required error={e.country} className="sm:col-span-2">
        <select id="f-country" name="country" className="field" autoComplete="country" defaultValue={address?.country ?? "GH"}>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Address" name="line1" required autoComplete="address-line1" defaultValue={address?.line1} error={e.line1} className="sm:col-span-2" />
      <Field label="Apartment, suite, landmark" name="line2" autoComplete="address-line2" defaultValue={address?.line2 ?? ""} className="sm:col-span-2" />
      <Field label="Town / city" name="city" required autoComplete="address-level2" defaultValue={address?.city} error={e.city} />
      <Field label="Region / state" name="region" autoComplete="address-level1" defaultValue={address?.region ?? ""} />
      <Field label="Postal / ZIP code" name="postalCode" autoComplete="postal-code" defaultValue={address?.postalCode ?? ""} />
      <label className="flex min-h-11 items-center gap-3 self-end text-sm">
        <input type="checkbox" name="isDefault" value="1" defaultChecked={address?.isDefault} className="h-4 w-4 accent-indigo-800" />
        Use as my default address
      </label>
      {state && !state.errors && (
        <div className="sm:col-span-2">
          <FormMessage state={state} />
        </div>
      )}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <SubmitButton>Save address</SubmitButton>
        <Link href={cancelHref} className="btn btn-outline">
          Cancel
        </Link>
      </div>
    </form>
  );
}
