import type { Article, CategorySlug } from "@/lib/types";

/**
 * Cible éditoriale : 1 article par heure, soit 24 articles par jour, répartis
 * entre les rubriques (le Worker sert en priorité la rubrique la moins servie).
 */
export const CATEGORY_ORDER: CategorySlug[] = [
  "france",
  "international",
  "tech",
  "sport",
  "politique",
  "science",
  "culture",
];

export const DAILY_CATEGORY_QUOTA: Record<CategorySlug, number> = {
  // 18 articles par jour : un par heure de 6 h à 23 h (heure de Paris),
  // comme le créneau horaire du worker (HOURLY_ARTICLES_PER_DAY).
  france: 3,
  international: 3,
  politique: 3,
  sport: 3,
  tech: 2,
  science: 2,
  culture: 2,
};

export const DAILY_TOTAL_TARGET = CATEGORY_ORDER.reduce((sum, category) => sum + DAILY_CATEGORY_QUOTA[category], 0);
export const MIN_CATEGORY_PER_DAY = 1;
export const MAX_CATEGORY_PER_DAY = 4;

// Scoring (règle produit) : >= 80 publiable, 60-79 brouillon/réserve, < 60 ignoré.
export const PUBLISH_SCORE_THRESHOLD = 80;
export const DRAFT_SCORE_MIN = 60;
export const MAJOR_TOPIC_SCORE = 90;

export function getCategoryQuota(category: CategorySlug) {
  return DAILY_CATEGORY_QUOTA[category] ?? 3;
}

export function getMissingArticleCountByCategory(category: CategorySlug, published: number) {
  return Math.max(0, getCategoryQuota(category) - Math.max(0, published));
}

export type CategoryQuotaStatus = {
  category: CategorySlug;
  quota: number;
  published: number;
  missing: number;
  isComplete: boolean;
  isLate: boolean;
  belowMinimum: boolean;
  progress: number;
};

export function getCategoryQuotaStatus(category: CategorySlug, published: number): CategoryQuotaStatus {
  const quota = getCategoryQuota(category);
  const safePublished = Math.max(0, published);
  return {
    category,
    quota,
    published: safePublished,
    missing: Math.max(0, quota - safePublished),
    isComplete: safePublished >= quota,
    isLate: safePublished < quota,
    belowMinimum: safePublished < MIN_CATEGORY_PER_DAY,
    progress: quota > 0 ? Math.min(1, safePublished / quota) : 1,
  };
}

export type DailyPublishingStatus = {
  date: string;
  totalPublished: number;
  totalTarget: number;
  progress: number;
  categories: CategoryQuotaStatus[];
  lateCategories: CategorySlug[];
  completeCategories: CategorySlug[];
};

export function getDailyPublishingStatus(
  publishedByCategory: Partial<Record<CategorySlug, number>>,
  date = new Date(),
): DailyPublishingStatus {
  const categories = CATEGORY_ORDER.map((category) => getCategoryQuotaStatus(category, publishedByCategory[category] ?? 0));
  const totalPublished = categories.reduce((sum, entry) => sum + entry.published, 0);

  return {
    date: formatDateKey(date, "Europe/Paris"),
    totalPublished,
    totalTarget: DAILY_TOTAL_TARGET,
    progress: DAILY_TOTAL_TARGET > 0 ? Math.min(1, totalPublished / DAILY_TOTAL_TARGET) : 1,
    categories,
    lateCategories: categories.filter((entry) => entry.isLate).map((entry) => entry.category),
    completeCategories: categories.filter((entry) => entry.isComplete).map((entry) => entry.category),
  };
}

/**
 * Décision quota + score (pure, sans I/O). Le quota ne force jamais un article
 * de score < 60, et une catégorie déjà complète n'accepte qu'un sujet majeur.
 */
export function shouldPublishArticle(input: { score?: number; category: CategorySlug; publishedToday: number }): {
  publish: boolean;
  reason: string;
} {
  const score = input.score ?? 0;

  if (score < DRAFT_SCORE_MIN) {
    return { publish: false, reason: "Score < 60 : ignoré." };
  }

  const quota = getCategoryQuota(input.category);

  if (input.publishedToday >= quota) {
    return score >= MAJOR_TOPIC_SCORE
      ? { publish: true, reason: "Quota atteint mais score >= 90 (sujet majeur)." }
      : { publish: false, reason: "Quota catégorie atteint : réserver en brouillon." };
  }

  if (score >= PUBLISH_SCORE_THRESHOLD) {
    return { publish: true, reason: "Score >= 80 : publiable." };
  }

  return { publish: false, reason: "Score 60-79 : brouillon / validation humaine." };
}

function formatDateKey(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/**
 * Compte les articles publiés pour une date donnée (fuseau Europe/Paris par défaut),
 * par catégorie. Fonctionne aussi bien sur mocks que sur données D1.
 */
export function countPublishedByCategoryForDate(
  articles: Article[],
  date = new Date(),
  timeZone = "Europe/Paris",
): Record<CategorySlug, number> {
  const targetKey = formatDateKey(date, timeZone);
  const counts = Object.fromEntries(CATEGORY_ORDER.map((category) => [category, 0])) as Record<CategorySlug, number>;

  for (const article of articles) {
    if (article.status !== "published" || !article.publishedAt) {
      continue;
    }
    if (formatDateKey(new Date(article.publishedAt), timeZone) !== targetKey) {
      continue;
    }
    if (article.category in counts) {
      counts[article.category] += 1;
    }
  }

  return counts;
}
