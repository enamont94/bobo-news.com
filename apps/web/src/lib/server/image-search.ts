import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export type ImageSearchResult = {
  url: string;
  thumbnailUrl?: string;
  alt: string;
  credit?: string;
  source: "serper";
  width?: number;
  height?: number;
  query: string;
  httpStatus: number;
  candidates: string[];
};

type SerperImage = {
  title?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  source?: string;
};

const SERPER_ENDPOINT = "https://google.serper.dev/images";
const REQUEST_TIMEOUT = 10_000;
const MIN_WIDTH = 400;
const MIN_HEIGHT = 300;
const STOP_WORDS = new Set([
  "le", "la", "les", "un", "une", "des", "de", "du", "d", "et", "ou", "a", "à", "au", "aux",
  "en", "dans", "sur", "pour", "face", "après", "avant", "entre", "vers", "chez", "par", "avec",
  "son", "sa", "ses", "ce", "cette", "qui", "que", "plus", "sans", "sous", "leurs", "leur",
]);

export function buildSerperQuery(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word.toLocaleLowerCase("fr-FR")))
    .slice(0, 3)
    .join(" ");
}

function isCandidateImage(url?: string): url is string {
  return Boolean(url && /^https:\/\//i.test(url) && !/(logo|favicon|icon|pixel|tracking|placeholder|avatar|watermark)/i.test(url));
}

export async function searchArticleImage(title: string): Promise<ImageSearchResult | null> {
  const apiKey = process.env.SERPER_API_KEY;
  const enabled = process.env.IMAGE_SEARCH_ENABLED === "true";
  const query = buildSerperQuery(title);

  if (!enabled || !apiKey || !query) return null;

  const body = JSON.stringify({ q: query, gl: "fr", hl: "fr", num: 3 });

  try {
    const response = await fetch(SERPER_ENDPOINT, {
      method: "POST",
      headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({})) as { images?: SerperImage[]; message?: string };

    if (!response.ok) {
      console.error(`[Bobo News image search] Serper ${response.status} for "${query}": ${payload.message ?? "réponse invalide"}`);
      return null;
    }

    const images = (payload.images ?? []).filter((image) => isCandidateImage(image.imageUrl));
    const selected = images.find((image) =>
      (image.imageWidth ?? MIN_WIDTH) >= MIN_WIDTH && (image.imageHeight ?? MIN_HEIGHT) >= MIN_HEIGHT,
    );

    if (!selected?.imageUrl) {
      console.warn(`[Bobo News image search] Serper 200 sans image exploitable pour "${query}"`);
      return null;
    }

    return {
      url: selected.imageUrl,
      thumbnailUrl: isCandidateImage(selected.thumbnailUrl) ? selected.thumbnailUrl : undefined,
      alt: selected.title?.slice(0, 300) ?? title,
      credit: selected.source ? `Source : ${selected.source}` : undefined,
      source: "serper",
      width: selected.imageWidth,
      height: selected.imageHeight,
      query,
      httpStatus: response.status,
      candidates: images.flatMap((image) => [image.imageUrl, image.thumbnailUrl]).filter(isCandidateImage),
    };
  } catch (error) {
    console.error(`[Bobo News image search] Serper network error for "${query}":`, error);
    return null;
  }
}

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
      // Try the next Serper image, then the thumbnail fallback.
    }
  }

  return { path: "", downloaded: false };
}

export function isImageSearchConfigured(): boolean {
  return process.env.IMAGE_SEARCH_ENABLED === "true" && Boolean(process.env.SERPER_API_KEY);
}
