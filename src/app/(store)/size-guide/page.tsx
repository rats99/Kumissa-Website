import type { Metadata } from "next";
import { ContentPage, HelpAside } from "@/components/content-page";

export const metadata: Metadata = {
  title: "Size guide",
  description: "Kumissa size guide: body measurements for sizes XS to XL with UK, EU and US equivalents.",
  alternates: { canonical: "/size-guide" },
};

const SIZES = [
  { size: "XS", uk: "6", eu: "34", us: "2", bust: "80–83", waist: "62–65", hip: "88–91" },
  { size: "S", uk: "8", eu: "36", us: "4", bust: "84–87", waist: "66–69", hip: "92–95" },
  { size: "M", uk: "10–12", eu: "38–40", us: "6–8", bust: "88–94", waist: "70–76", hip: "96–102" },
  { size: "L", uk: "14", eu: "42", us: "10", bust: "95–100", waist: "77–82", hip: "103–108" },
  { size: "XL", uk: "16", eu: "44", us: "12", bust: "101–106", waist: "83–88", hip: "109–114" },
];

export default function SizeGuidePage() {
  return (
    <ContentPage
      eyebrow="Help"
      title="Size guide"
      intro="Measurements below are body measurements in centimetres. Fit notes for each piece are listed under “Details & fit” on its page."
      aside={<HelpAside />}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-[0.9375rem]">
          <caption className="sr-only">Kumissa sizes with international equivalents and body measurements</caption>
          <thead>
            <tr className="border-b border-ink/30">
              {["Size", "UK", "EU", "US", "Bust (cm)", "Waist (cm)", "Hip (cm)"].map((h) => (
                <th key={h} scope="col" className="eyebrow py-3 pr-4 font-medium text-stone">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {SIZES.map((row) => (
              <tr key={row.size}>
                <th scope="row" className="py-3 pr-4 font-display text-xl font-normal">
                  {row.size}
                </th>
                <td className="py-3 pr-4">{row.uk}</td>
                <td className="py-3 pr-4">{row.eu}</td>
                <td className="py-3 pr-4">{row.us}</td>
                <td className="py-3 pr-4">{row.bust}</td>
                <td className="py-3 pr-4">{row.waist}</td>
                <td className="py-3 pr-4">{row.hip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>How to measure</h2>
      <ul>
        <li><strong className="font-medium">Bust</strong> — around the fullest part, with the tape level across your back.</li>
        <li><strong className="font-medium">Waist</strong> — around the narrowest part of your torso, usually just above the navel.</li>
        <li><strong className="font-medium">Hip</strong> — around the fullest part, about 20 cm below your waist.</li>
      </ul>
      <h2>Between sizes?</h2>
      <p>
        For tailored pieces, take the larger size — our seam allowances make it easy for a tailor to take a garment in. For relaxed and bias-cut
        pieces, take the smaller. If you are unsure, send us your measurements and we will advise before you order.
      </p>
    </ContentPage>
  );
}
