import type { Metadata } from "next";
import Link from "next/link";
import { ContentPage } from "@/components/content-page";

export const metadata: Metadata = { title: "Terms of sale", description: "The terms that apply when you order from Kumissa.", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <ContentPage eyebrow="Legal" title="Terms of sale" intro="These terms apply to every order placed on this website. Please read them before you buy.">
      <h2>Orders</h2>
      <p>
        Placing an order is an offer to buy. Your order is accepted once your payment has been confirmed and you have received our confirmation
        email. We may decline or cancel an order — for example if a piece turns out to be unavailable — in which case any payment is refunded in
        full.
      </p>
      <h2>Availability</h2>
      <p>
        Our pieces are made in limited quantities from deadstock fabric. The number shown as available is the number we have. Adding a piece to
        your bag or wishlist does not reserve it; pieces are held for you only while you complete payment. Once an edition is sold out we may
        not be able to produce it again.
      </p>
      <h2>Prices and payment</h2>
      <p>
        Prices are shown in Ghanaian cedi (GH₵) and include any taxes applicable in Ghana. Shipping is added at checkout. Payment is taken in
        full at the time of ordering through Paystack.
      </p>
      <h2>Delivery</h2>
      <p>
        Delivery options, times and costs are set out on our <Link href="/shipping">shipping page</Link>. For international orders, import
        duties and taxes charged by the destination country are the responsibility of the recipient.
      </p>
      <h2>Returns</h2>
      <p>
        Our <Link href="/returns">returns policy</Link> forms part of these terms.
      </p>
      <h2>Product images and colour</h2>
      <p>
        We make every effort to show colours and details accurately. Because screens vary, and because deadstock fabric can differ slightly
        along a roll, small variations between a photograph and the piece you receive are normal.
      </p>
      <h2>Governing law</h2>
      <p>These terms are governed by the laws of the Republic of Ghana.</p>
    </ContentPage>
  );
}
