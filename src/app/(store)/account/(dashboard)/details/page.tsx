import { DetailsForm, PasswordForm } from "@/components/account-forms";
import { requireUser } from "@/lib/auth";

export default async function DetailsPage() {
  const user = await requireUser("/account/details");
  return (
    <div className="grid max-w-3xl gap-14 md:grid-cols-2 md:gap-12">
      <section aria-labelledby="details-title">
        <h2 id="details-title" className="mb-6 font-display text-3xl">
          Your details
        </h2>
        <DetailsForm name={user.name} email={user.email} phone={user.phone ?? ""} />
      </section>
      <section aria-labelledby="password-title">
        <h2 id="password-title" className="mb-6 font-display text-3xl">
          Password
        </h2>
        <PasswordForm />
      </section>
    </div>
  );
}
