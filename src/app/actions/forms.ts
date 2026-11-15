"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { contactMessages, designRequests, newsletterSubscribers, products } from "@/db/schema";
import { sendDesignRequestNotification, sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { rateLimitVisitor } from "@/lib/rate-limit";

export type FormState = { ok: boolean; message: string; errors?: Record<string, string> } | null;

const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(200);

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export async function subscribeAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = email.safeParse(formData.get("email"));
  if (!parsed.success) return { ok: false, message: "Enter a valid email address." };
  if (!(await rateLimitVisitor("newsletter", 5, 600))) return { ok: false, message: "Please try again a little later." };
  await db.insert(newsletterSubscribers).values({ email: parsed.data }).onConflictDoNothing();
  return { ok: true, message: "Thank you — you are on the list." };
}

const requestSchema = z.object({
  productId: z.string().uuid(),
  name: z.string().trim().min(2, "Please tell us your name.").max(120),
  email,
  message: z.string().trim().max(2000).optional(),
});

/** "Request this design": records demand for a sold-out piece without promising a restock. */
export async function requestDesignAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = requestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the form.", errors: fieldErrors(parsed.error) };
  if (!(await rateLimitVisitor("design-request", 5, 600))) return { ok: false, message: "Please try again a little later." };
  const [product] = await db.select({ id: products.id, name: products.name }).from(products).where(eq(products.id, parsed.data.productId));
  if (!product) return { ok: false, message: "We could not find that design." };
  const request = { productName: product.name, name: parsed.data.name, email: parsed.data.email, message: parsed.data.message || null };
  await db.insert(designRequests).values({ productId: product.id, ...request });
  await sendDesignRequestNotification(request);
  return { ok: true, message: "Thank you. We have your request and will be in touch if we can make this design in another fabric." };
}

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please tell us your name.").max(120),
  email,
  subject: z.string().trim().max(160).optional(),
  message: z.string().trim().min(10, "Please write a short message.").max(4000),
});

export async function contactAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the form.", errors: fieldErrors(parsed.error) };
  if (!(await rateLimitVisitor("contact", 5, 600))) return { ok: false, message: "Please try again a little later." };
  const { name, email: from, subject, message } = parsed.data;
  await db.insert(contactMessages).values({ name, email: from, subject: subject ?? "", message });
  if (env.notifyEmail) {
    await sendEmail({
      to: env.notifyEmail,
      subject: `Website enquiry: ${subject || name}`,
      text: `${name} <${from}>\n\n${message}`,
      html: `<p><strong>${name.replace(/</g, "&lt;")}</strong> &lt;${from}&gt;</p><p style="white-space:pre-wrap">${message.replace(/</g, "&lt;")}</p>`,
    });
  }
  return { ok: true, message: "Thank you for your message. We reply within two working days." };
}
