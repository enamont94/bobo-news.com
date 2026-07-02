import { articlesMock } from "@/data/articles.mock";
import { calculateReadingTime, generateSlug, normalizeArticleStatus, normalizeBadge, normalizeCategory } from "@/lib/article-utils";
import type { Article, CategorySlug } from "@/lib/types";

const NOW = new Date("2026-07-02T12:00:00+02:00").getTime();

let articlesStore: Article[] = articlesMock.map(normalizeArticle);

export type ArticleWriteInput = Partial<Omit<Article, "id" | "readingTime">> & {
  id?: string;
  title: string;
};

export function getAllArticles() {
  return [...articlesStore];
}

export function getPublishedArticles() {
  return getAllArticles().filter((article) => article.status === "published");
}

export function getArticleBySlug(slug: string) {
  return getPublishedArticles().find((article) => article.slug === slug);
}

export function getArticleById(id: string) {
  return getAllArticles().find((article) => article.id === id);
}

export function getArticlesByCategory(category: CategorySlug) {
  return getPublishedArticles()
    .filter((article) => article.category === category)
    .sort(byScoreThenFreshness);
}

export function getHomeHeroArticle() {
  return getPublishedArticles()
    .filter((article) => (article.score ?? 0) >= 85 && hoursSince(article) <= 12)
    .sort(byScoreThenFreshness)[0];
}

export function getFeaturedArticles(limit = 6) {
  return getPublishedArticles()
    .filter((article) => (article.score ?? 0) >= 80)
    .sort(byScoreThenFreshness)
    .slice(0, limit);
}

export function getLatestArticles(limit = 10) {
  return getPublishedArticles().sort(byFreshness).slice(0, limit);
}

export function getTimelineItems(limit = 7) {
  return getPublishedArticles()
    .filter((article) => hoursSince(article) <= 24)
    .sort(byFreshness)
    .slice(0, limit);
}

export function getTrendingArticles(limit = 4) {
  return getPublishedArticles()
    .filter((article) => (article.score ?? 0) >= 80)
    .sort((a, b) => {
      const tagDelta = (b.tags?.length ?? 0) - (a.tags?.length ?? 0);
      return tagDelta || byScoreThenFreshness(a, b);
    })
    .slice(0, limit);
}

export function getRelatedArticles(articleId: string, limit = 3) {
  const article = getArticleById(articleId);

  if (!article) {
    return [];
  }

  if (article.relatedArticles?.length) {
    const relatedBySlug = article.relatedArticles
      .map((slug) => getArticleBySlug(slug))
      .filter((candidate): candidate is Article => Boolean(candidate));

    if (relatedBySlug.length >= limit) {
      return relatedBySlug.slice(0, limit);
    }
  }

  return getPublishedArticles()
    .filter((candidate) => candidate.id !== article.id && candidate.category === article.category)
    .sort(byScoreThenFreshness)
    .slice(0, limit);
}

export function getAdminArticles() {
  return getAllArticles();
}

export function createArticleMock(data: ArticleWriteInput) {
  const article = normalizeArticle({
    ...data,
    id: data.id ?? `mock-${Date.now()}`,
    slug: data.slug ?? generateSlug(data.title),
    excerpt: data.excerpt ?? "",
    content: data.content ?? "",
    category: normalizeCategory(data.category),
    status: normalizeArticleStatus(data.status),
    imageAlt: data.imageAlt,
    publishedAt: data.publishedAt,
    readingTime: calculateReadingTime(data.content),
  } as Article);

  articlesStore = [article, ...articlesStore];
  return article;
}

export function updateArticleMock(id: string, data: Partial<Article>) {
  let updated: Article | undefined;

  articlesStore = articlesStore.map((article) => {
    if (article.id !== id) {
      return article;
    }

    updated = normalizeArticle({
      ...article,
      ...data,
      id: article.id,
      slug: data.slug ?? article.slug,
      readingTime: calculateReadingTime(data.content ?? article.content, article.readingTime),
    });

    return updated;
  });

  return updated;
}

function normalizeArticle(article: Article): Article {
  return {
    ...article,
    slug: article.slug || generateSlug(article.title),
    category: normalizeCategory(article.category),
    status: normalizeArticleStatus(article.status),
    badge: normalizeBadge(article.badge),
    content: article.content ?? "",
    readingTime: article.readingTime || calculateReadingTime(article.content),
    seoTitle: article.seoTitle ?? `${article.title} - Bobo News`,
    seoDescription: article.seoDescription ?? article.excerpt,
  };
}

function hoursSince(article: Article) {
  if (!article.publishedAt) {
    return Number.POSITIVE_INFINITY;
  }

  return (NOW - new Date(article.publishedAt).getTime()) / 3_600_000;
}

function byFreshness(a: Article, b: Article) {
  return new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime();
}

function byScoreThenFreshness(a: Article, b: Article) {
  const scoreA = a.score ?? 0;
  const scoreB = b.score ?? 0;

  if (scoreB !== scoreA) {
    return scoreB - scoreA;
  }

  return byFreshness(a, b);
}
