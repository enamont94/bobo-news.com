import { adminArticles } from "@/data/mock-admin";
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
  return adminArticles.find((article) => article.id === id);
}

export function getAdminStats() {
  return {
    published: adminArticles.filter((article) => article.status === "published").length,
    drafts: adminArticles.filter((article) => article.status === "draft").length,
    scheduled: adminArticles.filter((article) => article.status === "scheduled").length,
    total: adminArticles.length,
  };
}

export function getLatestAdminArticles(limit = 5) {
  return [...adminArticles]
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, limit);
}

export function getTopScoredAdminArticles(limit = 5) {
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
    ...article.content.context,
    "",
    "Les faits",
    ...article.content.facts,
    "",
    "Ce qu'il faut retenir",
    ...article.content.takeaway,
  ].join("\n");
}
