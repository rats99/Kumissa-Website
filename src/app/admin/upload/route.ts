import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";
import { saveImage, UploadError } from "@/lib/storage";

/** Image upload for the admin. Admins only; same-origin only. */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Not authorised." }, { status: 403 });

  // The session cookie is SameSite=Lax, which already blocks cross-site POSTs;
  // checking Origin as well is cheap defence in depth against CSRF.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && new URL(origin).host !== host && origin !== env.appUrl) {
    return NextResponse.json({ error: "Cross-site upload refused." }, { status: 403 });
  }
  if (!(await rateLimit(`upload:${user.id}`, 120, 600))) return NextResponse.json({ error: "Too many uploads. Please wait a moment." }, { status: 429 });

  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file received." }, { status: 400 });
  try {
    return NextResponse.json(await saveImage(file));
  } catch (error) {
    if (error instanceof UploadError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[upload]", error);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}
