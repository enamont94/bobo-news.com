import { CATEGORY_IDS, resolveCategory } from "@bobo/categories";
import type { Article, ArticleSections, ArticleStatus, CategorySlug, EditorialBadge } from "@/lib/types";

export const ARTICLE_STATUSES: ArticleStatus[] = ["draft", "published", "scheduled", "archived"];
// Registre officiel partagé : aucune liste locale.
export const CATEGORY_SLUGS: CategorySlug[] = [...CATEGORY_IDS];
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

/** Libellé, slug ou ancien slug (« Tech », « Économie »…) → slug officiel ; repli « france ». */
export function normalizeCategory(category?: string): CategorySlug {
  return resolveCategory(category ?? "") ?? "france";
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

export function getArticleEditorialSignals(article: Article) {
  const normalizedText = [article.title, article.excerpt, article.chapo, article.content, ...(article.tags ?? [])]
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const ageHours = getArticleAgeHours(article);

  if (article.category !== "sport") {
    return {
      eventStatus: "evergreen" as const,
      freshnessScore: Math.max(50, 100 - Math.min(ageHours, 120) * 0.5),
      isStale: false,
    };
  }

  const isAnalysis = /analyse|bilan|ce quil faut retenir|ce qu il faut retenir|retour sur|apres match|apres la course|debrief|debriefing/.test(normalizedText);
  const isFinished = /remporte|s impose|victoire|a battu|a gagne|confirme|a confirme|qualifie|elimine|termine|finale|classement|resultat/.test(normalizedText);
  const isLiveOrUpcoming = /en direct|live|suivez|a suivre|avant match|avant le match|preview|a venir|prochainement|ce soir|demain/.test(normalizedText);

  let eventStatus: "upcoming" | "live" | "finished" | "analysis" | "evergreen" = "evergreen";

  if (isAnalysis) {
    eventStatus = "analysis";
  } else if (isLiveOrUpcoming && ageHours <= 6) {
    eventStatus = "live";
  } else if (isLiveOrUpcoming) {
    eventStatus = "upcoming";
  } else if (isFinished || ageHours > 24) {
    eventStatus = isFinished ? "finished" : "analysis";
  }

  const recencyScore = Math.max(0, 100 - Math.min(ageHours, 96) * 3);
  const statusPenalty =
    eventStatus === "analysis" ? 5 : eventStatus === "finished" ? 12 : eventStatus === "upcoming" ? 18 : eventStatus === "live" ? 10 : 0;
  const freshnessScore = Math.max(0, Math.min(100, recencyScore - statusPenalty));
  const isStale = (eventStatus === "upcoming" || eventStatus === "live") ? ageHours > 12 : eventStatus !== "evergreen" ? ageHours > 24 : false;

  return {
    eventStatus,
    freshnessScore,
    isStale,
  };
}

export function getArticleAgeHours(article: Article) {
  if (!article.publishedAt) {
    return Number.POSITIVE_INFINITY;
  }

  return (Date.now() - new Date(article.publishedAt).getTime()) / 3_600_000;
}
