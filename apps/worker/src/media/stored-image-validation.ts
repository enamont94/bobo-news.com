export type StoredImageValidation = {
  valid: boolean;
  reason?: string;
  format?: "webp";
  contentType?: string;
  bytes?: number;
};

function isPlaceholderUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  const value = url.toLowerCase();
  return value.includes("/fallback") || value.includes("/placeholder") || value.includes("/defaults/") || value.includes("default-image") || value.includes("category-image");
}

export async function validateStoredImage(url: string, publicSiteUrl: string): Promise<StoredImageValidation> {
  if (!url.startsWith("/media/") || isPlaceholderUrl(url)) return { valid: false, reason: "NOT_INTERNAL_OR_PLACEHOLDER" };
  const target = new URL(url, publicSiteUrl);
  if (target.origin !== new URL(publicSiteUrl).origin) return { valid: false, reason: "EXTERNAL_URL" };
  const response = await fetch(target, { headers: { "User-Agent": "BoboNewsStoredImageValidator/1.0" }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) return { valid: false, reason: `HTTP_${response.status}` };
  const contentType = (response.headers.get("content-type") ?? "").split(";", 1)[0].toLowerCase();
  if (contentType !== "image/webp") return { valid: false, reason: "INVALID_CONTENT_TYPE", contentType };
  const bytes = new Uint8Array(await response.arrayBuffer());
  const isWebp = bytes.length >= 12
    && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (!isWebp) return { valid: false, reason: "INVALID_WEBP_SIGNATURE", contentType, bytes: bytes.byteLength };
  return { valid: true, format: "webp", contentType, bytes: bytes.byteLength };
}

export { isPlaceholderUrl };
