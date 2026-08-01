const PRIVATE_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "0.0.0.0", "169.254.169.254"]);

export function assertSafeImageUrl(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("INVALID_IMAGE_URL");
  }

  const hostname = url.hostname.toLowerCase();
  if (url.protocol !== "https:") throw new Error("IMAGE_URL_MUST_USE_HTTPS");
  if (PRIVATE_HOSTS.has(hostname) || hostname.endsWith(".localhost") || hostname.endsWith(".internal")) {
    throw new Error("PRIVATE_IMAGE_HOST_BLOCKED");
  }
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|127\.)/.test(hostname)) {
    throw new Error("PRIVATE_IMAGE_IP_BLOCKED");
  }
  return url;
}

export async function validateRemoteImage(rawUrl: string, timeoutMs = 5000, maxBytes = 12 * 1024 * 1024): Promise<{ sha256: string }> {
  const url = assertSafeImageUrl(rawUrl);
  const response = await fetch(url, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(timeoutMs), headers: { Accept: "image/*" } });
  if (response.status >= 300 && response.status < 400) throw new Error("IMAGE_REDIRECT_REQUIRES_REVALIDATION");
  if (!response.ok) throw new Error(`IMAGE_HTTP_${response.status}`);
  const contentType = response.headers.get("content-type")?.split(";")[0].toLowerCase();
  if (!contentType?.startsWith("image/")) throw new Error("IMAGE_CONTENT_TYPE_INVALID");
  const contentLength = Number(response.headers.get("content-length") ?? 0);
  if (contentLength > maxBytes) throw new Error("IMAGE_TOO_LARGE");

  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) throw new Error("IMAGE_SIZE_INVALID");
  if (!looksLikeImage(bytes, contentType)) throw new Error("IMAGE_MIME_SIGNATURE_INVALID");
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return { sha256: Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("") };
}

function looksLikeImage(bytes: Uint8Array, contentType: string): boolean {
  if (contentType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8;
  if (contentType === "image/png") return bytes.slice(0, 8).every((v, i) => v === [137, 80, 78, 71, 13, 10, 26, 10][i]);
  if (contentType === "image/gif") return new TextDecoder().decode(bytes.slice(0, 6)) === "GIF89a" || new TextDecoder().decode(bytes.slice(0, 6)) === "GIF87a";
  if (contentType === "image/webp") return new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
  return true;
}
