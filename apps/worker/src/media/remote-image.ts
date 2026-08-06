import type { DownloadedImage } from "./media-types";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const ALLOWED_MIME: Record<string, "jpg" | "png" | "webp" | "gif" | "avif"> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };

function blockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  if (/^127\.|^10\.|^192\.168\.|^169\.254\.|^0\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  if (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:")) return true;
  return false;
}

function sniffMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes.slice(0, 8).every((v, i) => v === [137, 80, 78, 71, 13, 10, 26, 10][i])) return "image/png";
  if (bytes.length >= 12 && new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP") return "image/webp";
  if (bytes.length >= 12 && new TextDecoder().decode(bytes.slice(4, 8)) === "ftyp") {
    const brand = new TextDecoder().decode(bytes.slice(8, 12));
    if (brand === "avif" || brand === "avis") return "image/avif";
  }
  if (bytes.length >= 6 && ["GIF87a", "GIF89a"].includes(new TextDecoder().decode(bytes.slice(0, 6)))) return "image/gif";
  return null;
}

export async function hashBytes(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((v) => v.toString(16).padStart(2, "0")).join("");
}

export async function downloadImage(sourceUrl: string): Promise<DownloadedImage> {
  let current = sourceUrl;
  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
    const url = new URL(current);
    if (!/^https?:$/.test(url.protocol) || blockedHostname(url.hostname)) throw new Error("IMAGE_URL_BLOCKED");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    let response: Response;
    try {
      response = await fetch(url, { redirect: "manual", headers: { "User-Agent": "BoboNews/1.0 (https://bobo-news.com)" }, signal: controller.signal });
    } finally { clearTimeout(timeout); }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || redirect === MAX_REDIRECTS) throw new Error("IMAGE_REDIRECT_LIMIT");
      current = new URL(location, url).toString();
      continue;
    }
    if (!response.ok) throw new Error(`IMAGE_DOWNLOAD_HTTP_${response.status}`);
    const declaredLength = Number(response.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_BYTES || !response.body) throw new Error("IMAGE_TOO_LARGE");
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength < 64 || bytes.byteLength > MAX_BYTES) throw new Error("IMAGE_SIZE_INVALID");
    // Trust the sniffed magic-byte signature over the Content-Type header:
    // several news CDNs serve valid images under "application/octet-stream"
    // or similarly mismatched types, which used to be rejected outright even
    // though the bytes were a legitimate image.
    const sniffed = sniffMime(new Uint8Array(bytes));
    if (!sniffed) throw new Error("IMAGE_MIME_INVALID");
    const extension = ALLOWED_MIME[sniffed];
    if (!extension) throw new Error("IMAGE_FORMAT_UNSUPPORTED");
    return { bytes, mimeType: sniffed, extension, width: 0, height: 0, sha256: await hashBytes(bytes), sizeBytes: bytes.byteLength };
  }
  throw new Error("IMAGE_DOWNLOAD_FAILED");
}

export function isBlockedImageHost(hostname: string): boolean { return blockedHostname(hostname); }

export async function convertToWebp(images: ImagesBinding, image: DownloadedImage): Promise<DownloadedImage> {
  const input = new Response(image.bytes).body;
  if (!input) throw new Error("IMAGE_PROCESSING_INPUT_FAILED");
  const transformed = await images.input(input).transform({ width: 1200, height: 675, fit: "cover" }).output({ format: "image/webp", quality: 82 });
  const response = transformed.response();
  const bytes = await response.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX_BYTES) throw new Error("IMAGE_PROCESSED_SIZE_INVALID");
  return { bytes, mimeType: "image/webp", extension: "webp", width: 1200, height: 675, sha256: await hashBytes(bytes), sizeBytes: bytes.byteLength };
}
