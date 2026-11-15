import type { ReactNode } from "react";

/** Layout for text-led pages: shipping, returns, policies. */
export function ContentPage({ eyebrow, title, intro, children, aside }: { eyebrow: string; title: ReactNode; intro?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="container-page pb-24 pt-12 md:pt-20">
      <header className="max-w-3xl">
        <p className="eyebrow text-stone">{eyebrow}</p>
        <h1 className="display mt-5 text-5xl md:text-7xl">{title}</h1>
        {intro && <p className="mt-6 max-w-2xl text-[1.0625rem] leading-relaxed text-ink/80">{intro}</p>}
      </header>
      <div className="mt-12 grid gap-12 border-t border-line pt-12 lg:grid-cols-12 lg:gap-16">
        <div className="prose-kumissa min-w-0 max-w-2xl text-[1.0125rem] leading-relaxed text-ink/85 lg:col-span-7">{children}</div>
        {aside && <aside className="lg:col-span-4 lg:col-start-9">{aside}</aside>}
      </div>
    </div>
  );
}

export function HelpAside() {
  return (
    <div className="bg-paper p-7">
      <h2 className="font-display text-2xl">Need a hand?</h2>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink/80">We are a small studio and answer every message ourselves, usually within two working days.</p>
      <a href="/contact" className="btn btn-outline btn-sm mt-5">
        Contact us
      </a>
    </div>
  );
}
