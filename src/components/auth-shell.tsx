import type { ReactNode } from "react";

/** Centred, narrow layout shared by sign-in, register and password pages. */
export function AuthShell({ eyebrow, title, intro, children, footer }: { eyebrow: string; title: ReactNode; intro?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="container-page py-16 md:py-24">
      <div className="mx-auto max-w-md">
        <p className="eyebrow text-stone">{eyebrow}</p>
        <h1 className="display mt-4 text-5xl">{title}</h1>
        {intro && <p className="mt-4 text-ink/75">{intro}</p>}
        <div className="mt-9">{children}</div>
        {footer && <div className="mt-9 border-t border-line pt-7 text-[0.9375rem]">{footer}</div>}
      </div>
    </div>
  );
}
