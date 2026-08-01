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
  imageWidth?: number;
  imageHeight?: number;
  thumbnailUrl?: string;
  thumbnailWidth?: number;
  thumbnailHeight?: number;
  source?: string;
  domain?: string;
  link?: string;
  position?: number;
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
const cache = new Map<string, { expiresAt: number; result: ImageSearchResult | null }>();
const DEFAULT_CACHE_TTL = 6 * 60 * 60 * 1000;
const DEFAULT_DAILY_BUDGET = 2500;
let dailyDate = new Date().toISOString().slice(0, 10);
let dailyRequests = 0;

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

  const cacheKey = `${query}|fr|fr|3`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.result;

  const today = new Date().toISOString().slice(0, 10);
  if (today !== dailyDate) {
    dailyDate = today;
    dailyRequests = 0;
  }
  const budget = Number(process.env.SERPER_DAILY_REQUEST_BUDGET ?? DEFAULT_DAILY_BUDGET);
  if (dailyRequests >= budget) {
    console.error(JSON.stringify({ event: "serper_budget_exceeded", budget, query }));
    return null;
  }
  dailyRequests += 1;

  const body = JSON.stringify({
    q: query,
    gl: process.env.SERPER_COUNTRY ?? "fr",
    hl: process.env.SERPER_LANGUAGE ?? "fr",
    num: Math.min(10, Math.max(1, Number(process.env.SERPER_RESULTS_LIMIT ?? 3))),
  });

  try {
    let response: Response | undefined;
    let payload: { images?: SerperImage[]; message?: string } = {};
    for (let attempt = 0; attempt < 3; attempt += 1) {
      response = await fetch(SERPER_ENDPOINT, {
        method: "POST",
        headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT),
        cache: "no-store",
      });
      payload = await response.json().catch(() => ({})) as { images?: SerperImage[]; message?: string };
      if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt + Math.random() * 150));
    }

    if (!response || !response.ok) {
      console.error(`[Bobo News image search] Serper ${response?.status ?? 0} for "${query}": ${payload.message ?? "réponse invalide"}`);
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

    const result: ImageSearchResult = {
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
    cache.set(cacheKey, { result, expiresAt: Date.now() + Number(process.env.IMAGE_SEARCH_CACHE_TTL_SECONDS ?? 21600) * 1000 || DEFAULT_CACHE_TTL });
    return result;
  } catch (error) {
    console.error(`[Bobo News image search] Serper network error for "${query}":`, error);
    return null;
  }
}

export function isImageSearchConfigured(): boolean {
  return process.env.IMAGE_SEARCH_ENABLED === "true" && Boolean(process.env.SERPER_API_KEY);
}
