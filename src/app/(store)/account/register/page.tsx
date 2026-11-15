import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/account-forms";
import { AuthShell } from "@/components/auth-shell";
import { getCurrentUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect(safeNext(next));
  return (
    <AuthShell
      eyebrow="Account"
      title="Create an account"
      intro="Keep your orders, addresses and wishlist in one place."
      footer={
        <p>
          Already have an account?{" "}
          <Link href={`/account/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">
            Sign in
          </Link>
          .
        </p>
      }
    >
      <RegisterForm next={next} />
      <p className="mt-5 text-[0.8125rem] leading-relaxed text-stone">
        By creating an account you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-2">
          terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          privacy policy
        </Link>
        .
      </p>
    </AuthShell>
  );
}
