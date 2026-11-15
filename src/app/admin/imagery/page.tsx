import { clearSiteImageAction } from "@/app/actions/admin";
import { SiteImageForm } from "@/components/admin-inline-forms";
import { PageHeader } from "@/components/admin-ui";
import { db } from "@/db";
import { siteImages } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { IMAGE_SLOTS } from "@/lib/imagery-slots";

export const metadata = { title: "Imagery" };

export default async function AdminImageryPage() {
  await requireAdmin();
  const rows = await db.select().from(siteImages);
  const bySlot = new Map(rows.map((r) => [r.slot, r]));
  return (
    <>
      <PageHeader
        title="Imagery"
        description="Campaign and editorial photographs used on the homepage and About page. Each slot shows an illustrated placeholder until you upload a photograph. Product photographs are uploaded on each product."
      />
      <ul className="grid gap-8 sm:grid-cols-2 xl:grid-cols-3">
        {IMAGE_SLOTS.map((slot) => {
          const current = bySlot.get(slot.key) ?? null;
          return (
            <li key={slot.key} className="border border-line bg-bone/40 p-5">
              <h2 className="font-display text-xl">{slot.label}</h2>
              <p className="mb-4 mt-1 text-sm text-stone">{slot.guidance}</p>
              <SiteImageForm key={current?.url ?? "empty"} slot={slot.key} current={current ? { url: current.url, alt: current.alt } : null} />
              {current && (
                <form action={clearSiteImageAction} className="mt-3">
                  <input type="hidden" name="slot" value={slot.key} />
                  <button type="submit" className="eyebrow link-quiet text-stone hover:text-clay-700">
                    Remove and use placeholder
                  </button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
