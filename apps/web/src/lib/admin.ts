import type { AdminArticleStats } from "@/services/articles.service";
import { getAdminArticleById as fetchAdminArticleById, getAdminArticles, getAdminArticleStats, getPublishedArticles } from "@/services/articles.service";
import { countPublishedByCategoryForDate, getDailyPublishingStatus } from "@/lib/editorial-quota";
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
  economie: "Économie",
  culture: "Culture",
};

export function getAdminArticleById(id: string) {
  return fetchAdminArticleById(id);
}

export async function getAdminStats(): Promise<AdminArticleStats> {
  const exact = await getAdminArticleStats();
  if (exact) return exact;
  const adminArticles = await getAdminArticles();

  return {
    published: (await getPublishedArticles()).length,
    drafts: adminArticles.filter((article) => article.status === "draft").length,
    scheduled: adminArticles.filter((article) => article.status === "scheduled").length,
    total: adminArticles.length,
    errors: adminArticles.filter((article) => article.failureReason || article.publicationBlockedReason).length,
    missingImages: adminArticles.filter((article) => article.status === "published" && !article.imageUrl).length,
    upcoming: adminArticles.filter((article) => article.status === "scheduled").slice(0, 8).map((article) => ({ id: article.id, title: article.title, category: article.category, scheduled_at: article.scheduledAt ?? null })),
  };
}

/**
 * Statut « Objectif éditorial du jour » : publications d'aujourd'hui par
 * catégorie face au quota (18/jour : un article par heure de 6 h à 23 h). Alimenté par les articles
 * publiés (D1 via le service ; fallback mock). Prêt pour une requête D1 datée.
 */
export async function getDailyEditorialStatus() {
  const published = await getPublishedArticles();
  const publishedByCategory = countPublishedByCategoryForDate(published);
  return getDailyPublishingStatus(publishedByCategory);
}

export async function getLatestAdminArticles(limit = 5) {
  return [...(await getAdminArticles())]
    .sort((a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime())
    .slice(0, limit);
}

export async function getTopScoredAdminArticles(limit = 5) {
  const adminArticles = await getAdminArticles();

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
