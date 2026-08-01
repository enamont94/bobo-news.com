import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ImageSearchResult } from "./image-search";

const REQUEST_TIMEOUT = 10_000;

export async function downloadArticleImage(
  articleId: string,
  result: ImageSearchResult,
): Promise<{ path: string; downloaded: boolean; attemptedUrl?: string }> {
  const targetDir = path.join(process.cwd(), "public", "media", "photos", "articles");
  const targetPath = path.join(targetDir, `${articleId}.jpg`);
  await mkdir(targetDir, { recursive: true });

  for (const candidate of result.candidates) {
    try {
      const response = await fetch(candidate, { signal: AbortSignal.timeout(REQUEST_TIMEOUT) });
      if (!response.ok) continue;
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length < 1024) continue;
      await writeFile(targetPath, buffer);
      return { path: `/media/photos/articles/${articleId}.jpg`, downloaded: true, attemptedUrl: candidate };
    } catch {
      // Continue with the next Serper candidate and thumbnail.
    }
  }

  return { path: "", downloaded: false };
}
