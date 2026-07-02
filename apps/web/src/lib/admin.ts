import { getAdminArticles, getArticleById, getPublishedArticles } from "@/services/articles.service";
import type { Article, ArticleStatus, CategorySlug } from "@/lib/types";

export const adminStatusLabels: Record<ArticleStatus, string> = {
  draft: "Brouillon",
  scheduled: "Programmé",
  published: "Publié",
  archived: "Archivé",
};

export const categoryLabels: Record<CategorySlug, string> = {
  france: "France",
  international: "International",
  tech: "Tech",
  sport: "Sport",
  politique: "Politique",
  science: "Science",
  culture: "Culture",
};

export function getAdminArticleById(id: string) {
  return getArticleById(id);
}

export function getAdminStats() {
  const adminArticles = getAdminArticles();

  return {
    published: getPublishedArticles().length,
    drafts: adminArticles.filter((article) => article.status === "draft").length,
    scheduled: adminArticles.filter((article) => article.status === "scheduled").length,
    total: adminArticles.length,
  };
}

export function getLatestAdminArticles(limit = 5) {
  return [...getAdminArticles()]
    .sort((a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime())
    .slice(0, limit);
}

export function getTopScoredAdminArticles(limit = 5) {
  const adminArticles = getAdminArticles();

  return [...adminArticles].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, limit);
}

export function formatAdminDate(value?: string) {
  if (!value) {
    return "Non publié";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function articleContentToTextarea(article?: Article) {
  if (!article) {
    return "";
  }

  return [
    "Contexte",
    ...(article.sections?.context ? [article.sections.context] : []),
    "",
    "Les faits",
    ...(article.sections?.facts ?? []),
    "",
    ...(article.sections?.perspective ? ["Perspective", article.sections.perspective, ""] : []),
    "Ce qu'il faut retenir",
    ...(article.sections?.takeaway ?? []),
    "",
    "Contenu",
    article.content,
  ].join("\n");
}
