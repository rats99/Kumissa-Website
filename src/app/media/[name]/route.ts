import { readImage } from "@/lib/storage";

/** Serves uploaded images from UPLOAD_DIR. File names are random and immutable. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const data = await readImage((await params).name);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
