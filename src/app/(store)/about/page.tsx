import type { Metadata } from "next";
import Link from "next/link";
import { EditorialMedia } from "@/components/editorial-media";
import { Plate } from "@/components/plate";

export const metadata: Metadata = {
  title: "About",
  description:
    "Kumissa is a Ghanaian womenswear label working with deadstock fabric. Why our editions are small, what deadstock is, and what we can honestly say about it.",
  alternates: { canonical: "/about" },
};

const PRINCIPLES = [
  ["Start with the cloth", "We do not design a collection and then go looking for fabric. We find a roll first, and let its weight, colour and length decide what it should become."],
  ["Make only what the cloth allows", "A roll yields a fixed number of pieces. We cut that number — not more by stretching the pattern, not fewer to seem rare."],
  ["Finish it properly", "Small runs leave room for the things that make clothes last: French seams, proper facings, hems with enough allowance to alter."],
  ["Say when it is gone", "When an edition sells out we mark it sold out. We do not hint at restocks we cannot promise."],
];

export default function AboutPage() {
  return (
    <>
      {/* ── Opening ── */}
      <section className="container-page pt-12 md:pt-20">
        <p className="eyebrow text-stone">About Kumissa</p>
        <h1 className="display mt-6 max-w-6xl text-[clamp(3rem,8vw,8rem)]">
          Clothes with a beginning <em className="text-clay-600">and an end.</em>
        </h1>
        <div className="mt-10 grid gap-8 md:mt-14 lg:grid-cols-12 lg:gap-16">
          <p className="max-w-xl text-xl leading-relaxed lg:col-span-6 lg:col-start-7">
            Kumissa is a womenswear label from Ghana. We design and make in Accra, in small editions, using deadstock fabric — and we let the
            fabric decide how many pieces there will be.
          </p>
        </div>
      </section>
      <div className="container-page mt-12 md:mt-16">
        <div className="relative aspect-[4/5] overflow-hidden bg-indigo-800 sm:aspect-[16/9] lg:aspect-[21/9]">
          <EditorialMedia
            slot="about-hero"
            sizes="100vw"
            priority
            fallback={<Plate style="dress-wrap" view="swatch" colour="#233f8a" className="absolute inset-0 h-full w-full" title="Indigo cloth; photography to follow" />}
          />
        </div>
      </div>

      {/* ── Identity ── */}
      <section aria-labelledby="who" className="container-page grid gap-10 py-20 md:py-28 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <p className="eyebrow text-clay-700">Who we are</p>
          <h2 id="who" className="display mt-5 text-[clamp(2.25rem,4.2vw,3.75rem)]">
            A studio, <em>not a factory.</em>
          </h2>
        </div>
        <div className="space-y-5 text-[1.0625rem] leading-relaxed text-ink/85 lg:col-span-6 lg:col-start-7">
          <p>
            Kumissa makes clothes for women who dress with intent: clean lines, considered proportions, colour used with confidence. Our shapes
            are contemporary and our reference points are close to home — the precision of Accra’s tailors, the ease of how people actually
            dress in the heat, the pleasure of a garment that has been properly made.
          </p>
          <p>
            We are deliberately small. Each piece is cut, sewn and finished in limited numbers, which lets us pay attention to the things that
            are easy to skip at scale. We would rather make eight dresses well than eighty quickly.
          </p>
        </div>
      </section>

      {/* ── Deadstock ── */}
      <section id="deadstock" aria-labelledby="deadstock-title" className="scroll-mt-36 bg-indigo-900 text-paper">
        <div className="container-page grid gap-12 py-20 md:py-28 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <div className="relative aspect-[4/5] overflow-hidden bg-clay-600">
              <EditorialMedia
                slot="about-fabric"
                sizes="(min-width: 1024px) 40vw, 100vw"
                fallback={<Plate style="dress-slip" view="swatch" colour="#b9562f" className="absolute inset-0 h-full w-full" title="Terracotta cloth; photography to follow" />}
              />
            </div>
          </div>
          <div className="flex flex-col justify-center lg:col-span-6 lg:col-start-7">
            <p className="eyebrow text-clay-400">The fabric</p>
            <h2 id="deadstock-title" className="display mt-5 text-[clamp(2.5rem,5vw,4.5rem)]">
              What deadstock is, <em>and why we use it.</em>
            </h2>
            <div className="mt-7 space-y-5 text-[1.0625rem] leading-relaxed text-paper/80">
              <p>
                Deadstock is fabric that has already been made and then left without a use: the end of a mill run, cloth from a cancelled order,
                surplus from a larger brand’s production. It is often excellent material. It simply has nowhere to go.
              </p>
              <p>
                Every Kumissa edition starts with a roll like this. Using it means good cloth is worn rather than left in storage or thrown
                away, and it means we are not asking a mill to weave new fabric for these pieces.
              </p>
              <p>
                It also sets a hard limit. A roll is a fixed length. Once we have cut everything it can give, there is no more of that fabric
                to buy — which is why each design exists in a small, exact number.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Scarcity ── */}
      <section aria-labelledby="limited" className="container-page py-20 md:py-28">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <p className="eyebrow text-clay-700">Limited production</p>
            <h2 id="limited" className="display mt-5 text-[clamp(2.25rem,4.2vw,3.75rem)]">
              Limited by the fabric, <em>not by design.</em>
            </h2>
          </div>
          <div className="space-y-5 text-[1.0625rem] leading-relaxed text-ink/85 lg:col-span-6 lg:col-start-7">
            <p>
              When you see “5 of 12 remaining” on a Kumissa piece, that is a count, not a slogan. Twelve is how many the roll allowed. Five is
              how many are left in our studio today. The number goes down each time one is bought, and it does not go back up.
            </p>
            <p>
              Once an edition has sold out, we usually cannot make that exact garment again, because the fabric it was cut from no longer
              exists. We may return to a shape we love in a different cloth, but it will be a new edition with its own character.
            </p>
            <p>
              If you have missed a piece, tell us. Every sold-out design has a <strong className="font-medium">Request this design</strong>{" "}
              button. We cannot promise to remake it, but we read every request, and they shape what we cut next when the right fabric turns up.
            </p>
          </div>
        </div>

        <ol className="mt-16 grid gap-x-10 gap-y-10 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map(([title, body], i) => (
            <li key={title}>
              <p className="font-display text-3xl font-light text-clay-600">0{i + 1}</p>
              <h3 className="mt-3 font-display text-2xl">{title}</h3>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink/75">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Quality + honesty ── */}
      <section aria-labelledby="quality" className="bg-sand">
        <div className="container-page grid gap-12 py-20 md:py-28 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <p className="eyebrow text-clay-700">Quality over quantity</p>
            <h2 id="quality" className="display mt-5 text-[clamp(2.25rem,4.2vw,3.75rem)]">
              Made to be <em>kept.</em>
            </h2>
            <div className="mt-7 max-w-xl space-y-5 text-[1.0625rem] leading-relaxed text-ink/85">
              <p>
                The most useful thing a garment can do is stay in use. We choose fabrics for how they wear, cut with generous seam allowances
                so pieces can be altered, and include clear care instructions with everything we sell.
              </p>
              <p>
                Making fewer pieces also means we are not left with a stockroom of clothes nobody bought. What we cut, we expect to sell — and
                when it is sold, we stop.
              </p>
            </div>
            <div className="mt-10 max-w-xl border-t border-ink/20 pt-8">
              <h3 className="font-display text-2xl">What we can honestly say</h3>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink/80">
                Working with deadstock does not make clothing free of environmental impact, and we will not tell you it does. Making, finishing
                and delivering a garment still uses energy, water and transport. What deadstock changes is specific: these pieces begin with
                cloth that already exists, they are made in small numbers, and we avoid producing surplus. That is the part we can stand behind,
                so that is the part we talk about.
              </p>
            </div>
          </div>
          <div className="lg:col-span-5 lg:col-start-8">
            <div className="relative aspect-[4/5] overflow-hidden bg-clay-500">
              <EditorialMedia
                slot="about-studio"
                sizes="(min-width: 1024px) 40vw, 100vw"
                fallback={<Plate style="blazer" colour="#1d2c5e" backdrop="clay" className="absolute inset-0 h-full w-full" title="Illustrated blazer; photography to follow" />}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ── Close ── */}
      <section className="container-page py-20 text-center md:py-28">
        <p className="display mx-auto max-w-3xl text-[clamp(2rem,4vw,3.5rem)] leading-[1.1]">
          See what is in the studio now — <em className="text-clay-600">while it is.</em>
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-4">
          <Link href="/shop" className="btn btn-primary">
            Shop the collection
          </Link>
          <Link href="/contact" className="btn btn-outline">
            Get in touch
          </Link>
        </div>
      </section>
    </>
  );
}
