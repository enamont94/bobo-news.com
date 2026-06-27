import { buildCategorySections, extractTrendingTopics, parseGoogleNewsRss } from "@/lib/parser";
import type { Article, NewsDigest } from "@/types/article";

const GOOGLE_NEWS_FR_RSS = "https://news.google.com/rss?hl=fr&gl=FR&ceid=FR:fr";
const REVALIDATE_SECONDS = 300;

let lastDigest: NewsDigest | null = null;

/* Persistent article store — accumulates slugs across RSS refreshes so old links never 404 */
const articleStore = new Map<string, Article>();

function topSources(articles: Article[]) {
  const counts = new Map<string, number>();
  articles.forEach((article) => counts.set(article.source, (counts.get(article.source) ?? 0) + 1));
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([source, count]) => ({ source, count }));
}

function byDateDesc(a: Article, b: Article) {
  return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
}

function buildDigest(articles: Article[], fromCache = false): NewsDigest {
  const sorted = [...articles].sort((a, b) => b.score - a.score);
  const latest = [...articles].sort(byDateDesc);

  return {
    hero: sorted[0] ?? null,
    articles: sorted,
    latest: latest.slice(0, 18),
    breaking: latest.slice(0, 10),
    sections: buildCategorySections(sorted),
    topSources: topSources(articles),
    trendingTopics: extractTrendingTopics(articles),
    generatedAt: new Date().toISOString(),
    fromCache,
  };
}

export async function getGoogleNewsDigest(): Promise<NewsDigest> {
  try {
    const response = await fetch(GOOGLE_NEWS_FR_RSS, {
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml",
        "User-Agent": "BoboNews/1.0",
      },
      next: { revalidate: REVALIDATE_SECONDS },
    });

    if (!response.ok) {
      throw new Error(`Google News RSS unavailable: ${response.status}`);
    }

    const xml = await response.text();
    const articles = parseGoogleNewsRss(xml);
    /* Accumulate every seen article so old slugs remain resolvable */
    articles.forEach((a) => articleStore.set(a.slug, a));
    const digest = buildDigest(articles);
    lastDigest = digest;
    return digest;
  } catch {
    if (lastDigest) {
      return { ...lastDigest, fromCache: true };
    }

    return buildDigest([], true);
  }
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  const digest = await getGoogleNewsDigest();
  /* Check current digest first, then fall back to accumulated store */
  return digest.articles.find((a) => a.slug === slug) ?? articleStore.get(slug) ?? null;
}

export { GOOGLE_NEWS_FR_RSS, REVALIDATE_SECONDS };
