import type { NewsArticle, NewsCategorySlug, NewsQuery, NewsResult } from "./types";
import { serializeQuery } from "./queries";

type SerperNewsItem = {
  title?: string;
  link?: string;
  snippet?: string;
  date?: string;
  source?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
};

function config() {
  return process.env.IMAGE_SEARCH_ENABLED === "true" && process.env.SERPER_API_KEY
    ? process.env.SERPER_API_KEY
    : null;
}

export function isNewsSearchConfigured(): boolean {
  return Boolean(config());
}

function normalizeDate(value?: string): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function mapItem(item: SerperNewsItem, category: NewsCategorySlug, label: string, index: number): NewsArticle | null {
  if (!item.link || !/^https:\/\//i.test(item.link) || !item.title) return null;
  return {
    id: `${category}-${index}-${Buffer.from(item.link).toString("base64url").slice(0, 20)}`,
    title: item.title.trim(),
    description: item.snippet?.trim() ?? "",
    url: item.link,
    imageUrl: item.imageUrl ?? item.thumbnailUrl ?? null,
    imageAlt: item.title,
    sourceName: item.source?.trim() ?? new URL(item.link).hostname,
    publishedAt: normalizeDate(item.date),
    category,
    categoryLabel: label,
    language: "fr",
  };
}

export async function fetchNewsArticles(options: {
  category: NewsCategorySlug;
  categoryLabel: string;
  query: NewsQuery;
  start?: number;
}): Promise<NewsResult> {
  const apiKey = config();
  if (!apiKey) return { articles: [], nextCursor: null, totalEstimate: 0 };

  const response = await fetch("https://google.serper.dev/news", {
    method: "POST",
    headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ q: serializeQuery(options.query), gl: "fr", hl: "fr", num: 10, page: options.start ?? 1 }),
    cache: "no-store",
  });

  const payload = await response.json().catch(() => ({})) as { news?: SerperNewsItem[]; message?: string };
  if (!response.ok) {
    console.error(`[Bobo News news search] Serper ${response.status}: ${payload.message ?? "réponse invalide"}`);
    return { articles: [], nextCursor: null, totalEstimate: 0 };
  }

  const articles = (payload.news ?? [])
    .map((item, index) => mapItem(item, options.category, options.categoryLabel, index))
    .filter((item): item is NewsArticle => Boolean(item));
  return { articles, nextCursor: null, totalEstimate: articles.length };
}

export async function fetchNewsArticlesWithFallback(options: Parameters<typeof fetchNewsArticles>[0]): Promise<NewsResult> {
  return fetchNewsArticles(options);
}
