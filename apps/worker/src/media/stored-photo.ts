import type { R2Bucket } from "@cloudflare/workers-types";

/** Read our own R2 photographs without fetching this Worker recursively. */
export async function readStoredPhoto(bucket: R2Bucket | undefined, publicBase: string | undefined, url: string) {
  if (!bucket || !publicBase) return null;
  const base = new URL(publicBase.endsWith("/") ? publicBase : publicBase + "/");
  const target = new URL(url, base);
  if (target.origin !== base.origin || !target.pathname.startsWith(base.pathname)) return null;
  const key = decodeURIComponent(target.pathname.slice(base.pathname.length));
  if (!key || key.split("/").some(part => part === "..")) throw new Error("PHOTO_STORAGE_KEY_INVALID");
  const object = await bucket.get(key);
  if (!object) throw new Error("PHOTO_STORAGE_OBJECT_MISSING");
  return { bytes: await object.arrayBuffer(), mimeType: object.httpMetadata?.contentType ?? "image/webp" };
}
