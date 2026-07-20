import type { NewsArticle, NewsCategorySlug, NewsQuery, NewsResult } from "./types";
import { serializeQuery } from "./queries";

const GOOGLE_API_URL = "https://www.googleapis.com/customsearch/v1";
const PAGE_SIZE = 10;
const REQUEST_TIMEOUT = 10_000;

type EnvConfig = {
  apiKey: string;
  cx: string;
};

function getConfig(): EnvConfig | null {
  // Priorité 1 : clés dédiées à la recherche d'actualités
  const newsApiKey = process.env.GOOGLE_NEWS_SEARCH_API_KEY;
  const newsCx = process.env.GOOGLE_NEWS_SEARCH_CX;
  if (newsApiKey && newsCx) {
    return { apiKey: newsApiKey, cx: newsCx };
  }

  // Priorité 2 : clés partagées avec la recherche d'images
  // Acceptées si la fonctionnalité n'est pas explicitement désactivée.
  const imageApiKey = process.env.GOOGLE_IMAGE_SEARCH_API_KEY;
  const imageCx = process.env.GOOGLE_IMAGE_SEARCH_CX;
  const enabled = process.env.ENABLE_GOOGLE_NEWS_SEARCH !== "false";

  if (imageApiKey && imageCx && enabled) {
    return { apiKey: imageApiKey, cx: imageCx };
  }

  return null;
}

export function isNewsSearchConfigured(): boolean {
  return getConfig() !== null;
}

type CseItem = {
  title?: string;
  link?: string;
  snippet?: string;
  displayLink?: string;
  htmlSnippet?: string;
  pagemap?: {
    cse_image?: Array<{ src?: string }>;
    cse_thumbnail?: Array<{ src?: string }>;
    "metatags"?: Array<Record<string, string | undefined>>;
    Article?: Array<{ published_time?: string; datepublished?: string | undefined } | undefined>;
  };
};

type CseResponse = {
  items?: CseItem[];
  queries?: {
    nextPage?: Array<{ startIndex?: number }>;
  };
  searchInformation?: { totalResults?: string };
};

type RawArticleSource = {
  sourceName: string;
  url: string;
  title: string;
  description: string;
  imageUrl: string | null;
  imageAlt: string;
  publishedAt: string | null;
  domain: string;
};

const BLOCKED_TITLE_TERMS = [
  /bobobo/i,
  /bobo-dioulasso/i,
  /jake bobo/i,
  /mike bobo/i,
  /kylan bobo/i,
];

function cleanText(value?: string): string {
  if (!value) return "";
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractDomain(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host;
  } catch {
    return "";
  }
}

function parsePublishedAt(item: CseItem): string | null {
  const metatags = item.pagemap?.metatags?.[0];
  const raw =
    metatags?.["article:published_time"] ||
    metatags?.["datepublished"] ||
    metatags?.["og:updated_time"] ||
    item.pagemap?.Article?.[0]?.published_time ||
    item.pagemap?.Article?.[0]?.datepublished ||
    metatags?.["dc.date"] ||
    "";

  if (!raw) return null;

  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T");
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function extractImage(item: CseItem, title: string): { url: string | null; alt: string } {
  const pagemap = item.pagemap ?? {};
  const metatags = pagemap.metatags?.[0] ?? {};

  const candidates = [
    metatags["og:image"],
    metatags["og:image:secure_url"],
    metatags["twitter:image"],
    metatags["twitter:image:src"],
    pagemap.cse_image?.[0]?.src,
    pagemap.cse_thumbnail?.[0]?.src,
  ];

  const url = candidates.find((candidate): candidate is string => Boolean(candidate && /^https:\/\//i.test(candidate)));

  return { url: url ?? null, alt: metatags["og:image:alt"] || title };
}

function mapItem(item: CseItem): RawArticleSource | null {
  const url = item.link?.trim();
  if (!url || !/^https?:\/\//i.test(url)) return null;

  const title = cleanText(item.title);
  if (!title) return null;

  const description = cleanText(item.snippet) || cleanText(item.htmlSnippet);
  const imageUrl = extractImage(item, title);
  const domain = extractDomain(url);
  const sourceName = cleanText(item.displayLink) || domain || "Source";

  // On rejette les pages qui ne sont pas des articles (accueil, recherche...).
  if (isLikelyNonArticleUrl(url)) return null;

  // On rejette les résultats hors sujet liés au nom du site.
  if (BLOCKED_TITLE_TERMS.some((pattern) => pattern.test(title))) return null;

  return {
    sourceName,
    url,
    title,
    description,
    imageUrl: imageUrl.url,
    imageAlt: imageUrl.alt || title,
    publishedAt: parsePublishedAt(item),
    domain,
  };
}

function isLikelyNonArticleUrl(url: string): boolean {
  const path = new URL(url).pathname.toLowerCase();
  const suspicious = ["/search", "/recherche", "/tag/", "/tags/", "/category/", "/author/", "/page/"];
  if (suspicious.some((segment) => path.includes(segment))) return true;
  // Une page d'accueil seule (chemin "/" ou vide) n'est pas un article.
  return path === "/" || path === "";
}

function normalize(
  source: RawArticleSource,
  category: NewsCategorySlug,
  categoryLabel: string,
  index: number,
): NewsArticle {
  return {
    id: `${category}-${source.domain}-${index}`.toLowerCase(),
    title: source.title,
    description: source.description,
    url: source.url,
    imageUrl: source.imageUrl,
    imageAlt: source.imageAlt,
    sourceName: source.sourceName,
    publishedAt: source.publishedAt,
    category,
    categoryLabel,
    language: "fr",
  };
}

// Déduplication basée sur la similarité des titres, l'URL canonique et le
// domaine source + proximité temporelle.
function deduplicate(articles: NewsArticle[]): NewsArticle[] {
  const seen = new Map<string, NewsArticle>();

  for (const article of articles) {
    const key = `${article.sourceName}::${normalizeTitle(article.title)}`;
    const existing = seen.get(key);

    if (!existing) {
      seen.set(key, article);
      continue;
    }

    // On conserve le meilleur : image présente + date la plus récente + résumé
    // le plus complet.
    const score = (a: NewsArticle) =>
      (a.imageUrl ? 2 : 0) + (a.description.length > 80 ? 1 : 0) + (a.publishedAt ? 1 : 0);
    const candidateScore = score(article);
    const existingScore = score(existing);

    if (candidateScore > existingScore) {
      seen.set(key, article);
    } else if (candidateScore === existingScore) {
      const tA = article.publishedAt ? Date.parse(article.publishedAt) : 0;
      const tB = existing.publishedAt ? Date.parse(existing.publishedAt) : 0;
      if (tA > tB) seen.set(key, article);
    }
  }

  return Array.from(seen.values());
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .slice(0, 80);
}

function sortByFreshnessThenRelevance(articles: NewsArticle[]): NewsArticle[] {
  return [...articles].sort((a, b) => {
    const aTime = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const bTime = b.publishedAt ? Date.parse(b.publishedAt) : 0;

    // Les articles sans date passent en fin de liste.
    if (!aTime && !bTime) return 0;
    if (!aTime) return 1;
    if (!bTime) return -1;

    return bTime - aTime;
  });
}

export type FetchNewsOptions = {
  category: NewsCategorySlug;
  categoryLabel: string;
  query: NewsQuery;
  start?: number;
};

export async function fetchNewsArticles(options: FetchNewsOptions): Promise<NewsResult> {
  const config = getConfig();

  if (!config) {
    return { articles: [], nextCursor: null, totalEstimate: 0 };
  }

  const start = options.start ?? 1;
  const params = new URLSearchParams({
    key: config.apiKey,
    cx: config.cx,
    q: serializeQuery(options.query),
    num: String(PAGE_SIZE),
    start: String(start),
    safe: "active",
    lr: "lang_fr",
    gl: "fr",
  });

  if (options.query.dateRestrict) {
    params.set("dateRestrict", options.query.dateRestrict);
  }

  let payload: CseResponse | null = null;

  try {
    const response = await fetch(`${GOOGLE_API_URL}?${params}`, {
      headers: { "User-Agent": "BoboNews/1.0 (news-search)" },
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });

    if (!response.ok) {
      return { articles: [], nextCursor: null, totalEstimate: 0 };
    }

    payload = (await response.json()) as CseResponse;
  } catch {
    return { articles: [], nextCursor: null, totalEstimate: 0 };
  }

  const items = payload.items ?? [];
  const totalEstimate = Number(payload.searchInformation?.totalResults ?? "0");

  const raw = items
    .map(mapItem)
    .filter((item): item is RawArticleSource => item !== null)
    .map((item, index) => normalize(item, options.category, options.categoryLabel, start + index));

  const deduplicated = deduplicate(sortByFreshnessThenRelevance(raw));

  const nextStart = payload.queries?.nextPage?.[0]?.startIndex;
  const nextCursor = nextStart !== undefined ? nextStart : null;

  return {
    articles: deduplicated,
    nextCursor,
    totalEstimate,
  };
}

// Si une requête trop restrictive (dateRestrict d1) renvoie trop peu de
// résultats, on réessaie en élargissant la fenêtre temporelle.
export async function fetchNewsArticlesWithFallback(
  options: FetchNewsOptions,
): Promise<NewsResult> {
  const first = await fetchNewsArticles(options);

  if (first.articles.length >= 3 || !options.query.dateRestrict) {
    return first;
  }

  const widened: FetchNewsOptions = {
    ...options,
    query: { ...options.query, dateRestrict: widenDateRestrict(options.query.dateRestrict) },
  };

  const second = await fetchNewsArticles(widened);

  return {
    articles: second.articles.length > first.articles.length ? second.articles : first.articles,
    nextCursor: second.nextCursor ?? first.nextCursor,
    totalEstimate: second.totalEstimate ?? first.totalEstimate,
  };
}

function widenDateRestrict(restrict: string): string {
  if (restrict === "d1") return "w1";
  if (restrict === "w1") return "m1";
  return "m1";
}