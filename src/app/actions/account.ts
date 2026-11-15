"use server";

import { and, eq, gt, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { addresses, passwordResetTokens, users } from "@/db/schema";
import {
  createSession,
  destroyAllSessions,
  destroySession,
  hashPassword,
  randomToken,
  requireUser,
  safeNext,
  sha256,
  verifyPassword,
} from "@/lib/auth";
import { mergeGuestIntoUser } from "@/lib/cart";
import { getCountry } from "@/lib/countries";
import { sendPasswordReset } from "@/lib/email";
import { getGuestId } from "@/lib/guest";
import { rateLimit, rateLimitVisitor } from "@/lib/rate-limit";
import type { FormState } from "./forms";

const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(200);
const password = z.string().min(10, "Use at least 10 characters.").max(200);
const name = z.string().trim().min(2, "Enter your name.").max(120);
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number.");

function errorsOf(error: z.ZodError) {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
}

// A real hash to compare against when the email is unknown, so that response
// time does not reveal whether an account exists.
const DUMMY_HASH = "scrypt$32768$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==";

async function signIn(userId: string) {
  const guestId = await getGuestId();
  await createSession(userId);
  if (guestId) await mergeGuestIntoUser(guestId, userId);
}

export async function registerAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ name, email, password }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the form.", errors: errorsOf(parsed.error) };
  if (!(await rateLimitVisitor("register", 5, 3600))) return { ok: false, message: "Too many attempts. Please try again later." };

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data.email));
  if (existing) return { ok: false, message: "Please check the form.", errors: { email: "An account with this email already exists. Try signing in." } };

  const [user] = await db
    .insert(users)
    .values({ name: parsed.data.name, email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password) })
    .returning({ id: users.id });
  await signIn(user.id);
  redirect(safeNext(formData.get("next") as string | null));
}

export async function loginAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ email, password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Enter your email and password." };
  const allowed = (await rateLimitVisitor("login", 10, 600)) && (await rateLimit(`login-email:${parsed.data.email}`, 8, 900));
  if (!allowed) return { ok: false, message: "Too many sign-in attempts. Please wait a few minutes and try again." };

  const [user] = await db.select().from(users).where(eq(users.email, parsed.data.email));
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) return { ok: false, message: "That email and password do not match." };

  await signIn(user.id);
  redirect(safeNext(formData.get("next") as string | null, user.role === "admin" ? "/admin" : "/account"));
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function forgotPasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = email.safeParse(formData.get("email"));
  if (!parsed.success) return { ok: false, message: "Enter a valid email address." };
  if (!(await rateLimitVisitor("forgot", 5, 3600))) return { ok: false, message: "Too many attempts. Please try again later." };
  const [user] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.email, parsed.data));
  if (user) {
    const token = randomToken();
    await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id));
    await db.insert(passwordResetTokens).values({ id: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + 3_600_000) });
    await sendPasswordReset(user.email, token);
  }
  // Same answer either way, so this form cannot be used to discover accounts.
  return { ok: true, message: "If an account exists for that address, a reset link is on its way. It expires in one hour." };
}

export async function resetPasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ token: z.string().min(20).max(100), password }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the form.", errors: errorsOf(parsed.error) };
  if (!(await rateLimitVisitor("reset", 10, 3600))) return { ok: false, message: "Too many attempts. Please try again later." };
  const [row] = await db
    .select()
    .from(passwordResetTokens)
    .where(and(eq(passwordResetTokens.id, sha256(parsed.data.token)), gt(passwordResetTokens.expiresAt, new Date())));
  if (!row) return { ok: false, message: "This reset link has expired or has already been used. Please request a new one." };
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.password) }).where(eq(users.id, row.userId));
  await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, row.userId));
  await destroyAllSessions(row.userId);
  await signIn(row.userId);
  redirect("/account");
}

export async function updateDetailsAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = z.object({ name, phone: phone.or(z.literal("")) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the form.", errors: errorsOf(parsed.error) };
  await db.update(users).set({ name: parsed.data.name, phone: parsed.data.phone || null }).where(eq(users.id, user.id));
  revalidatePath("/account", "layout");
  return { ok: true, message: "Your details have been updated." };
}

export async function changePasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = z.object({ current: z.string().min(1).max(200), password }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the form.", errors: errorsOf(parsed.error) };
  if (!(await rateLimit(`password:${user.id}`, 8, 900))) return { ok: false, message: "Too many attempts. Please try again later." };
  const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!row || !(await verifyPassword(parsed.data.current, row.passwordHash))) {
    return { ok: false, message: "Please check the form.", errors: { current: "That is not your current password." } };
  }
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.password) }).where(eq(users.id, user.id));
  // Sign out every other device, then start a fresh session here.
  await destroyAllSessions(user.id);
  await createSession(user.id);
  return { ok: true, message: "Your password has been changed." };
}

const addressSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  fullName: name,
  phone,
  line1: z.string().trim().min(3, "Enter your address.").max(160),
  line2: z.string().trim().max(160).optional(),
  city: z.string().trim().min(2, "Enter your town or city.").max(100),
  region: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
  country: z.string().refine((code) => !!getCountry(code), "Select a country."),
  isDefault: z.string().optional(),
});

export async function saveAddressAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = addressSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the form.", errors: errorsOf(parsed.error) };
  const { id, isDefault, ...fields } = parsed.data;
  const values = { ...fields, line2: fields.line2 || null, region: fields.region || null, postalCode: fields.postalCode || null };

  const mine = await db.select({ id: addresses.id }).from(addresses).where(eq(addresses.userId, user.id));
  if (!id && mine.length >= 10) return { ok: false, message: "You can save up to ten addresses." };
  const makeDefault = !!isDefault || mine.length === 0;

  let savedId = id || "";
  if (id) {
    // The user_id condition ensures customers can only ever edit their own addresses.
    const updated = await db.update(addresses).set(values).where(and(eq(addresses.id, id), eq(addresses.userId, user.id))).returning({ id: addresses.id });
    if (updated.length === 0) return { ok: false, message: "We could not find that address." };
  } else {
    const [row] = await db.insert(addresses).values({ ...values, userId: user.id }).returning({ id: addresses.id });
    savedId = row.id;
  }
  if (makeDefault) {
    await db.update(addresses).set({ isDefault: false }).where(and(eq(addresses.userId, user.id), ne(addresses.id, savedId)));
    await db.update(addresses).set({ isDefault: true }).where(and(eq(addresses.id, savedId), eq(addresses.userId, user.id)));
  }
  revalidatePath("/account/addresses");
  redirect("/account/addresses");
}

export async function deleteAddressAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  await db.delete(addresses).where(and(eq(addresses.id, id), eq(addresses.userId, user.id)));
  revalidatePath("/account/addresses");
}

export async function setDefaultAddressAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const [own] = await db.select({ id: addresses.id }).from(addresses).where(and(eq(addresses.id, id), eq(addresses.userId, user.id)));
  if (!own) return;
  await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, user.id));
  await db.update(addresses).set({ isDefault: true }).where(eq(addresses.id, own.id));
  revalidatePath("/account/addresses");
}
