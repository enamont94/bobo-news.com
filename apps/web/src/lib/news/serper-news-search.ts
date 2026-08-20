import type { Article, CategorySlug } from "@/lib/types";
import { getArticlesByCategory, getLatestArticles, searchArticles } from "@/services/articles.service";
import type { NewsArticle, NewsCategorySlug, NewsQuery, NewsResult } from "./types";
import { serializeQuery } from "./queries";

type SerperNewsItem = { title?: string; link?: string; snippet?: string; date?: string; source?: string; imageUrl?: string; thumbnailUrl?: string };
const LOCAL_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_LOCAL_NEWS_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const resultCache = new Map<string, { expiresAt: number; result: NewsResult }>();

function config() { return process.env.IMAGE_SEARCH_ENABLED === "true" && process.env.SERPER_API_KEY ? process.env.SERPER_API_KEY : null; }
export function isNewsSearchConfigured() { return Boolean(config()); }
function normalizeDate(value?: string) { if (!value) return null; const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString(); }
function isFreshLocalArticle(article: Article) {
  if (!article.publishedAt) return false;
  const publishedAt = new Date(article.publishedAt).getTime();
  return Number.isFinite(publishedAt) && publishedAt >= Date.now() - MAX_LOCAL_NEWS_AGE_MS && publishedAt <= Date.now() + 24 * 60 * 60 * 1000;
}

function mapItem(item: SerperNewsItem, category: NewsCategorySlug, label: string, index: number): NewsArticle | null {
  if (!item.link || !/^https:\/\//i.test(item.link) || !item.title) return null;
  return { id: `${category}-${index}-${Buffer.from(item.link).toString("base64url").slice(0, 20)}`, title: item.title.trim(), description: item.snippet?.trim() ?? "", url: item.link, imageUrl: item.imageUrl ?? item.thumbnailUrl ?? null, imageAlt: item.title, sourceName: item.source?.trim() ?? new URL(item.link).hostname, publishedAt: normalizeDate(item.date), category, categoryLabel: label, language: "fr" };
}

export async function fetchNewsArticles(options: { category: NewsCategorySlug; categoryLabel: string; query: NewsQuery; start?: number }): Promise<NewsResult> {
  const apiKey = config();
  if (!apiKey) return { articles: [], nextCursor: null, totalEstimate: 0, mode: "serper" };
  const response = await fetch("https://google.serper.dev/news", { method: "POST", headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" }, body: JSON.stringify({ q: serializeQuery(options.query), gl: "fr", hl: "fr", num: 10, page: options.start ?? 1 }), cache: "no-store", signal: AbortSignal.timeout(6500) });
  const payload = await response.json().catch(() => ({})) as { news?: SerperNewsItem[] };
  if (!response.ok) { console.error(`[Bobo News news search] provider_status=${response.status}`); return { articles: [], nextCursor: null, totalEstimate: 0, mode: "serper" }; }
  const articles = (payload.news ?? [])
    .map((item, index) => mapItem(item, options.category, options.categoryLabel, index))
    .filter((item): item is NewsArticle => Boolean(item))
    .filter((article) => !article.publishedAt || new Date(article.publishedAt).getTime() >= Date.now() - MAX_LOCAL_NEWS_AGE_MS);
  return { articles, nextCursor: articles.length >= 10 ? (options.start ?? 1) + 1 : null, totalEstimate: articles.length, mode: "serper" };
}

export async function fetchNewsArticlesWithFallback(options: Parameters<typeof fetchNewsArticles>[0]): Promise<NewsResult> {
  const cacheKey = `${options.category}|${serializeQuery(options.query)}|${options.start ?? 1}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;
  try {
    const remote = await fetchNewsArticles(options);
    if (remote.articles.length > 0) { setCached(cacheKey, remote); return remote; }
  } catch (error) { console.error("[Bobo News news search] provider_unavailable", error instanceof Error ? error.message : "unknown_error"); }
  try {
    const rss = await fetchGoogleNewsRss(options);
    if (rss.articles.length > 0) { setCached(cacheKey, rss); return rss; }
  } catch (error) { console.error("[Bobo News news search] rss_unavailable", error instanceof Error ? error.message : "unknown_error"); }
  const local = await searchLocalArticles(options);
  setCached(cacheKey, local);
  return local;
}

async function fetchGoogleNewsRss(options: Parameters<typeof fetchNewsArticles>[0]): Promise<NewsResult> {
  const query = `${options.query.query} ${options.query.excludeTerms.map((term) => `-${term}`).join(" ")} when:7d`;
  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=fr&gl=FR&ceid=FR:fr`;
  const response = await fetch(rssUrl, { cache: "no-store", signal: AbortSignal.timeout(6500), headers: { accept: "application/rss+xml, application/xml" } });
  if (!response.ok) return { articles: [], nextCursor: null, totalEstimate: 0, mode: "local" };
  const xml = await response.text();
  const articles = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]
    .map((match, index): NewsArticle | null => {
      const item = match[1] ?? "";
      const title = decodeXml(readXmlTag(item, "title"));
      const url = decodeXml(readXmlTag(item, "link"));
      const description = stripMarkup(decodeXml(readXmlTag(item, "description")));
      const sourceName = decodeXml(readXmlTag(item, "source")) || "Google News";
      const publishedAt = normalizeDate(decodeXml(readXmlTag(item, "pubDate")));
      if (!title || !url || !/^https?:\/\//i.test(url)) return null;
      return {
        id: `${options.category}-rss-${index}-${Buffer.from(url).toString("base64url").slice(0, 20)}`,
        title,
        description,
        url,
        imageUrl: null,
        imageAlt: title,
        sourceName,
        publishedAt,
        category: options.category,
        categoryLabel: options.categoryLabel,
        language: "fr",
      } satisfies NewsArticle;
    })
    .filter((article): article is NewsArticle => Boolean(article))
    .filter((article) => !article.publishedAt || new Date(article.publishedAt).getTime() >= Date.now() - MAX_LOCAL_NEWS_AGE_MS);

  return { articles, nextCursor: null, totalEstimate: articles.length, mode: "local" };
}

function readXmlTag(xml: string, tag: string) {
  return xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"))?.[1]?.trim() ?? "";
}

function decodeXml(value: string) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

function stripMarkup(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function getCached(key: string) { const entry = resultCache.get(key); if (!entry) return null; if (entry.expiresAt <= Date.now()) { resultCache.delete(key); return null; } return entry.result; }
function setCached(key: string, result: NewsResult) { resultCache.set(key, { expiresAt: Date.now() + LOCAL_CACHE_TTL_MS, result }); }

async function searchLocalArticles(options: Parameters<typeof fetchNewsArticles>[0]): Promise<NewsResult> {
  const requested = options.query.query.trim();
  let articles: Article[] = requested ? await searchArticles(requested) : await getLatestArticles(30);
  articles = articles.filter(isFreshLocalArticle);
  if (options.category !== "a-la-une") {
    const categoryArticles = articles.filter((article) => article.category === options.category);
    articles = categoryArticles.length > 0 ? categoryArticles : await getArticlesByCategory(options.category as CategorySlug);
  }
  // Ne jamais réintroduire des contenus historiques pour remplir artificiellement le flux.
  const page = Math.max(1, options.start ?? 1); const pageSize = 10; const offset = (page - 1) * pageSize;
  return { articles: articles.slice(offset, offset + pageSize).map((article) => toNewsArticle(article, options.category)), nextCursor: offset + pageSize < articles.length ? page + 1 : null, totalEstimate: articles.length, mode: "local" };
}

function toNewsArticle(article: Article, requestedCategory: NewsCategorySlug): NewsArticle {
  const category = requestedCategory === "a-la-une" ? article.category : requestedCategory;
  return { id: `local-${article.id}`, title: article.title, description: article.excerpt, url: `/articles/${article.slug}`, imageUrl: article.imageUrl ?? null, imageAlt: article.imageAlt ?? article.title, sourceName: "Bobo News", publishedAt: article.publishedAt ?? null, category: category as NewsCategorySlug, categoryLabel: category.charAt(0).toUpperCase() + category.slice(1), language: "fr" };
}
