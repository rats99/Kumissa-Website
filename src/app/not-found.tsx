import Link from "next/link";

export default function RootNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <Link href="/" className="font-display text-2xl tracking-[0.3em]">
        KUMISSA
      </Link>
      <h1 className="display mt-10 text-5xl">Page not found</h1>
      <Link href="/" className="btn btn-primary mt-9">
        Back to home
      </Link>
    </main>
  );
}
