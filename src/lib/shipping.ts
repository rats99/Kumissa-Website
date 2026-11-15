import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { shippingMethods } from "@/db/schema";
import { getCountry } from "./countries";

export type ShippingOption = {
  code: string;
  name: string;
  description: string;
  carrier: string;
  zone: string;
  price: number;
  eta: string;
};

/** All active methods. Prices live in the database — edit them in Admin → Shipping. */
export async function getActiveShippingMethods(): Promise<ShippingOption[]> {
  return db
    .select({
      code: shippingMethods.code,
      name: shippingMethods.name,
      description: shippingMethods.description,
      carrier: shippingMethods.carrier,
      zone: shippingMethods.zone,
      price: shippingMethods.price,
      eta: shippingMethods.eta,
    })
    .from(shippingMethods)
    .where(eq(shippingMethods.isActive, true))
    .orderBy(asc(shippingMethods.position));
}

/** Zones a destination country may use: its own zone, plus studio pickup inside Ghana. */
export function zonesForCountry(countryCode: string): string[] {
  const country = getCountry(countryCode);
  if (!country) return [];
  return country.zone === "ghana" ? ["ghana", "pickup"] : [country.zone];
}

/** Server-side lookup used at checkout: the method must be valid for the country. */
export async function resolveShippingMethod(code: string, countryCode: string): Promise<ShippingOption | null> {
  const zones = zonesForCountry(countryCode);
  if (zones.length === 0) return null;
  const [method] = await db
    .select()
    .from(shippingMethods)
    .where(
      and(
        eq(shippingMethods.code, code),
        eq(shippingMethods.isActive, true),
        inArray(shippingMethods.zone, zones as (typeof shippingMethods.zone.enumValues)[number][]),
      ),
    );
  return method ?? null;
}
