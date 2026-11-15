import type { Metadata } from "next";
import { ResetForm } from "@/components/account-forms";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <AuthShell eyebrow="Account" title="Choose a new password">
      <ResetForm token={token} />
    </AuthShell>
  );
}
