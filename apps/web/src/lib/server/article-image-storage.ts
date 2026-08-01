import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ImageSearchResult } from "./image-search";

const REQUEST_TIMEOUT = 10_000;
const MAX_BYTES = 12 * 1024 * 1024;

function isSafeRemoteUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    if (["localhost", "127.0.0.1", "0.0.0.0", "::1", "metadata.google.internal"].includes(host)) return false;
    if (/^(10|127)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\./.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

export async function downloadArticleImage(
  articleId: string,
  result: ImageSearchResult & { rightsStatus?: "pending_review" | "authorized" | "restricted" | "rejected" },
): Promise<{ path: string; downloaded: boolean; attemptedUrl?: string }> {
  if (result.rightsStatus !== "authorized") {
    console.warn(JSON.stringify({ event: "image_download_blocked_pending_rights_review", articleId }));
    return { path: "", downloaded: false };
  }
  const targetDir = path.join(process.cwd(), "public", "media", "photos", "articles");
  const targetPath = path.join(targetDir, `${articleId}.jpg`);
  await mkdir(targetDir, { recursive: true });

  for (const candidate of result.candidates) {
    if (!isSafeRemoteUrl(candidate)) continue;
    try {
      const head = await fetch(candidate, { method: "HEAD", signal: AbortSignal.timeout(REQUEST_TIMEOUT) });
      const contentLength = Number(head.headers.get("content-length") ?? 0);
      if (contentLength > MAX_BYTES) continue;
      const response = await fetch(candidate, { signal: AbortSignal.timeout(REQUEST_TIMEOUT) });
      if (!response.ok) continue;
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length < 1024 || buffer.length > MAX_BYTES) continue;
      await writeFile(targetPath, buffer);
      return { path: `/media/photos/articles/${articleId}.jpg`, downloaded: true, attemptedUrl: candidate };
    } catch {
      // Continue with the next Serper candidate and thumbnail.
    }
  }

  return { path: "", downloaded: false };
}
