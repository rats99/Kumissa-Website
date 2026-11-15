import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/account-forms";
import { AuthShell } from "@/components/auth-shell";
import { getCurrentUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(safeNext(next, user.role === "admin" ? "/admin" : "/account"));
  const nextParam = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <AuthShell
      eyebrow="Account"
      title="Sign in"
      intro="View your orders, saved addresses and wishlist."
      footer={
        <p>
          New to Kumissa?{" "}
          <Link href={`/account/register${nextParam}`} className="link">
            Create an account
          </Link>
          . You can also check out as a guest — no account needed.
        </p>
      }
    >
      <LoginForm next={next} />
    </AuthShell>
  );
}
