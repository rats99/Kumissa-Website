"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-5 py-24 text-center">
      <p className="eyebrow text-clay-700">Something went wrong</p>
      <h1 className="display mt-5 max-w-2xl text-5xl">We could not load this page.</h1>
      <p className="mt-5 max-w-md text-ink/75">Please try again. If you were paying for an order, you have not been charged twice — check your email for a confirmation.</p>
      <div className="mt-9 flex flex-wrap justify-center gap-4">
        <button type="button" onClick={reset} className="btn btn-primary">
          Try again
        </button>
        <Link href="/" className="btn btn-outline">
          Back to home
        </Link>
      </div>
    </main>
  );
}
