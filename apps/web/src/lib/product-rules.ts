import { articles } from "@/data/mock-articles";
import type { Article, CategorySlug } from "./types";

const NOW = new Date("2026-07-02T12:00:00+02:00").getTime();

function hoursSince(article: Article) {
  return (NOW - new Date(article.publishedAt).getTime()) / 3_600_000;
}

function byScoreThenFreshness(a: Article, b: Article) {
  if (b.score !== a.score) {
    return b.score - a.score;
  }

  return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
}

export function getPublishedArticles() {
  return articles.filter((article) => article.status === "published");
}

export function getHomeHeroArticle() {
  return getPublishedArticles()
    .filter((article) => article.score >= 85 && hoursSince(article) <= 12)
    .sort(byScoreThenFreshness)[0];
}

export function getFeaturedArticles(limit = 6) {
  return getPublishedArticles()
    .filter((article) => article.score >= 80)
    .sort(byScoreThenFreshness)
    .slice(0, limit);
}

export function getLatestArticles(limit = 10) {
  return getPublishedArticles()
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, limit);
}

export function getLiveFeed(limit = 7) {
  return getPublishedArticles()
    .filter((article) => hoursSince(article) <= 24)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, limit);
}

export function getArticlesByCategory(category: CategorySlug) {
  return getPublishedArticles()
    .filter((article) => article.category === category)
    .sort(byScoreThenFreshness);
}

export function getArticleBySlug(slug: string) {
  return getPublishedArticles().find((article) => article.slug === slug);
}

export function getRelatedArticles(article: Article, limit = 3) {
  return getPublishedArticles()
    .filter((candidate) => candidate.id !== article.id && candidate.category === article.category)
    .sort(byScoreThenFreshness)
    .slice(0, limit);
}
