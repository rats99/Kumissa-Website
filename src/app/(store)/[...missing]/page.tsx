import { notFound } from "next/navigation";

/** Any URL that matches nothing else gets the storefront's 404 page, with full navigation. */
export default function Missing() {
  notFound();
}
