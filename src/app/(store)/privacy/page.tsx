import type { Metadata } from "next";
import { ContentPage } from "@/components/content-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy policy", description: "How Kumissa collects, uses and protects your personal information.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <ContentPage eyebrow="Legal" title="Privacy policy" intro="This policy explains what personal information we collect when you use this website, why we collect it, and what we do with it.">
      <h2>What we collect</h2>
      <ul>
        <li><strong className="font-medium">Order details</strong> — your name, email address, phone number and delivery address, and what you bought.</li>
        <li><strong className="font-medium">Account details</strong> — if you create an account: your name, email and a securely hashed password, plus any addresses you save.</li>
        <li><strong className="font-medium">Messages</strong> — anything you send us through the contact or “Request this design” forms.</li>
        <li><strong className="font-medium">Newsletter</strong> — your email address, if you subscribe.</li>
      </ul>
      <h2>Payments</h2>
      <p>
        Payments are handled by Paystack. Your card or mobile money details are entered on Paystack’s own secure page and are never seen or
        stored by Kumissa. We receive only confirmation of whether a payment succeeded, the amount, and the payment method type.
      </p>
      <h2>How we use your information</h2>
      <ul>
        <li>To process, deliver and support your orders.</li>
        <li>To reply to your enquiries and design requests.</li>
        <li>To send our newsletter, if you asked for it. You can unsubscribe at any time.</li>
        <li>To keep the website secure and prevent fraud.</li>
      </ul>
      <h2>Who we share it with</h2>
      <p>
        Only the services needed to run the shop: Paystack (payments), our delivery partners including DHL Express (your name, address and
        phone number, to deliver your parcel), and our email provider. We do not sell your information.
      </p>
      <h2>Cookies</h2>
      <p>
        We use a small number of essential cookies: one to remember your shopping bag and wishlist, and one to keep you signed in. We do not
        use advertising or third-party tracking cookies.
      </p>
      <h2>Your rights</h2>
      <p>
        You may ask to see, correct or delete the personal information we hold about you by writing to <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
        We keep order records for as long as we are legally required to for tax and accounting purposes.
      </p>
    </ContentPage>
  );
}
