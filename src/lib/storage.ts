import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type OutputInfo } from "sharp";
import { env } from "./env";

/**
 * Image storage. Uploads are normalised with sharp (auto-rotated, capped at
 * 2400px, re-encoded as WebP) and written to UPLOAD_DIR, then served from
 * /media/<file>. To move to S3/R2 later, replace the three functions below —
 * nothing else in the app touches the filesystem.
 */

const MEDIA_PREFIX = "/media/";
const MAX_BYTES = 15 * 1024 * 1024;
const FILE_NAME = /^[a-z0-9]{24}\.webp$/;

export class UploadError extends Error {}

export async function saveImage(file: File): Promise<{ url: string; width: number; height: number }> {
  if (file.size === 0) throw new UploadError("The file is empty.");
  if (file.size > MAX_BYTES) throw new UploadError("Images must be 15 MB or smaller.");
  let output: { data: Buffer; info: OutputInfo };
  try {
    // sharp decodes the bytes itself, so a mislabelled or malicious file is rejected here.
    output = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new UploadError("That file is not an image we can read. Use JPG, PNG, WebP or AVIF.");
  }
  const name = `${randomBytes(12).toString("hex")}.webp`;
  await mkdir(env.uploadDir, { recursive: true });
  await writeFile(path.join(env.uploadDir, name), output.data);
  return { url: MEDIA_PREFIX + name, width: output.info.width, height: output.info.height };
}

export async function readImage(name: string): Promise<Buffer | null> {
  if (!FILE_NAME.test(name)) return null;
  try {
    return await readFile(path.join(env.uploadDir, name));
  } catch {
    return null;
  }
}

export async function deleteImage(url: string) {
  const name = url.startsWith(MEDIA_PREFIX) ? url.slice(MEDIA_PREFIX.length) : "";
  if (!FILE_NAME.test(name)) return;
  await unlink(path.join(env.uploadDir, name)).catch(() => {});
}

export const isStoredImageUrl = (url: string) => url.startsWith(MEDIA_PREFIX) && FILE_NAME.test(url.slice(MEDIA_PREFIX.length));
