import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/account-forms";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell
      eyebrow="Account"
      title="Reset your password"
      intro="Enter the email address you registered with and we will send you a link to choose a new password."
      footer={
        <Link href="/account/login" className="link">
          Back to sign in
        </Link>
      }
    >
      <ForgotForm />
    </AuthShell>
  );
}
