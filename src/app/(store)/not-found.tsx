import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page py-28 text-center md:py-40">
      <p className="eyebrow text-clay-700">Page not found</p>
      <h1 className="display mx-auto mt-5 max-w-3xl text-5xl md:text-7xl">
        This one is <em>no longer here.</em>
      </h1>
      <p className="mx-auto mt-6 max-w-md text-ink/75">The page may have moved, or the piece may have been retired. The rest of the collection is this way.</p>
      <div className="mt-9 flex flex-wrap justify-center gap-4">
        <Link href="/shop" className="btn btn-primary">
          Shop the collection
        </Link>
        <Link href="/" className="btn btn-outline">
          Back to home
        </Link>
      </div>
    </div>
  );
}
