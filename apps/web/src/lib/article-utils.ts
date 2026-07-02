import type { Article, ArticleSections, ArticleStatus, CategorySlug, EditorialBadge } from "@/lib/types";

export const ARTICLE_STATUSES: ArticleStatus[] = ["draft", "published", "scheduled", "archived"];
export const CATEGORY_SLUGS: CategorySlug[] = ["france", "international", "tech", "sport", "politique", "science", "culture"];
export const EDITORIAL_BADGES: EditorialBadge[] = ["Nouveau", "Mis à jour", "En direct", "Analyse", "Flash", "Vidéo"];

export function calculateReadingTime(content?: string, fallbackMinutes = 1) {
  const words = content?.trim().split(/\s+/).filter(Boolean).length ?? 0;

  if (words === 0) {
    return fallbackMinutes;
  }

  return Math.max(1, Math.ceil(words / 200));
}

export function generateSlug(title: string) {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

export function normalizeArticleStatus(status?: string): ArticleStatus {
  return ARTICLE_STATUSES.includes(status as ArticleStatus) ? (status as ArticleStatus) : "draft";
}

export function normalizeCategory(category?: string): CategorySlug {
  return CATEGORY_SLUGS.includes(category as CategorySlug) ? (category as CategorySlug) : "france";
}

export function normalizeBadge(badge?: string): EditorialBadge | undefined {
  if (!badge) {
    return undefined;
  }

  return EDITORIAL_BADGES.includes(badge as EditorialBadge) ? (badge as EditorialBadge) : undefined;
}

export function getArticleDisplayIntro(article: Article) {
  return article.chapo ?? article.excerpt;
}

export function getArticleSectionParagraphs(article: Article, key: keyof Pick<ArticleSections, "context" | "perspective">) {
  const value = article.sections?.[key];

  if (!value) {
    return [];
  }

  return value
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function getArticleContentParagraphs(article: Article) {
  return article.content
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}
