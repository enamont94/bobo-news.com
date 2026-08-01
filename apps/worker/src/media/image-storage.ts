import type { R2Bucket } from "@cloudflare/workers-types";

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

/** Persists a remote image when the optional R2 binding is configured. */
export async function persistArticleImage(
  bucket: R2Bucket | undefined,
  articleId: string | number,
  sourceUrl: string,
): Promise<string | null> {
  if (!bucket || !/^https:\/\//i.test(sourceUrl)) return null;

  const response = await fetch(sourceUrl, { redirect: "follow", signal: AbortSignal.timeout(8000) });
  if (!response.ok || !response.body) return null;

  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > MAX_IMAGE_BYTES) return null;

  const bytes = await response.arrayBuffer();
  if (bytes.byteLength < 1024 || bytes.byteLength > MAX_IMAGE_BYTES) return null;

  const key = `media/photos/articles/${String(articleId).replace(/[^a-zA-Z0-9_-]/g, "_")}.jpg`;
  await bucket.put(key, bytes, {
    httpMetadata: { contentType: response.headers.get("content-type")?.split(";")[0] || "image/jpeg", cacheControl: "public, max-age=31536000, immutable" },
    customMetadata: { sourceUrl },
  });
  return `/${key}`;
}
