import type { Metadata } from "next";
import Link from "next/link";
import { ContentPage, HelpAside } from "@/components/content-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Returns & exchanges",
  description: "Kumissa’s returns policy: unworn pieces may be returned within 14 days of delivery.",
  alternates: { canonical: "/returns" },
};

export default function ReturnsPage() {
  return (
    <ContentPage
      eyebrow="Help"
      title="Returns & exchanges"
      intro="We want you to be happy with what you have bought. If a piece is not right, you may return it within 14 days of delivery."
      aside={<HelpAside />}
    >
      <h2>How to return a piece</h2>
      <ul>
        <li>
          Write to <a href={`mailto:${SITE.email}`}>{SITE.email}</a> within 14 days of receiving your order, quoting your order number.
        </li>
        <li>We will reply with the return address and instructions.</li>
        <li>Send the piece back unworn, unwashed and unaltered, with its tags attached, within 7 days of our reply.</li>
        <li>Once it has reached us and been checked, we refund the price of the piece to your original payment method within 7 working days.</li>
      </ul>
      <h2>What to expect</h2>
      <ul>
        <li>Return postage is paid by the customer unless the piece arrived faulty or we sent the wrong item.</li>
        <li>Original shipping charges and any import duties are not refundable.</li>
        <li>Pieces remade for you in another fabric through “Request this design” are made to order and cannot be returned unless faulty.</li>
      </ul>
      <h2>Exchanges</h2>
      <p>
        Because each edition is small, we can only exchange for another size if one is still available. Tell us what you need when you write
        and we will check before you send anything back. If your size has gone, we will refund you instead.
      </p>
      <h2>Faulty pieces</h2>
      <p>
        Every piece is checked before it leaves the studio. If something reaches you with a fault, send us a photograph within 7 days of
        delivery and we will repair it, replace it if we can, or refund you in full, including shipping.
      </p>
      <p>
        See also <Link href="/shipping">shipping &amp; delivery</Link> and our <Link href="/size-guide">size guide</Link>.
      </p>
    </ContentPage>
  );
}
