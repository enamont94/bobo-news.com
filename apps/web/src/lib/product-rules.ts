import { articles } from "@/data/mock-articles";
import type { Article, CategorySlug, EditorialBadge, RawRssItem } from "./types";

const NOW = new Date("2026-07-02T12:00:00+02:00").getTime();

function hoursSince(article: Article) {
  return (NOW - new Date(article.publishedAt).getTime()) / 3_600_000;
}

function byScoreThenFreshness(a: Article, b: Article) {
  const scoreA = a.score ?? 0;
  const scoreB = b.score ?? 0;

  if (scoreB !== scoreA) {
    return scoreB - scoreA;
  }

  return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
}

export function getPublishedArticles() {
  return articles.filter((article) => article.status === "published");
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

export function getTrendingArticles(limit = 4) {
  return getPublishedArticles()
    .filter((article) => (article.score ?? 0) >= 80)
    .sort((a, b) => {
      const tagDelta = (b.tags?.length ?? 0) - (a.tags?.length ?? 0);
      return tagDelta || byScoreThenFreshness(a, b);
    })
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

export function cleanRssText(value: string) {
  return value
    .replace(/\s+/g, " ")
    .replace(/\s[-–|]\s(Le Monde|BFMTV|20 Minutes|Reuters|AFP|Franceinfo|L'Equipe).*$/i, "")
    .replace(/(Le Monde|BFMTV|20 Minutes|Reuters|AFP|Franceinfo|L'Equipe)\s*[-–|]\s*/gi, "")
    .trim();
}

export function inferCategoryFromText(title: string, description = "", fallback?: CategorySlug): CategorySlug {
  const text = `${title} ${description}`.toLocaleLowerCase("fr-FR");

  const rules: Array<{ category: CategorySlug; keywords: string[] }> = [
    { category: "tech", keywords: ["whatsapp", "apple", "openai", "cybersécurité", "cybersecurite", "réseaux sociaux", "ia"] },
    { category: "sport", keywords: ["football", "mercato", "coupe du monde", "ligue des champions", "tennis", "jo", "tour de france"] },
    { category: "culture", keywords: ["artiste", "cinéma", "cinema", "musique", "festival", "livre", "théâtre", "theatre"] },
    { category: "politique", keywords: ["gouvernement", "assemblée", "assemblee", "élection", "election", "ministre", "budget"] },
    { category: "science", keywords: ["climat", "santé publique", "sante publique", "recherche", "espace", "exoplanète", "exoplanete"] },
    { category: "international", keywords: ["guerre", "diplomatie", "géopolitique", "geopolitique", "ukraine", "otan", "kyiv"] },
    { category: "france", keywords: ["france", "transports", "justice", "société", "societe", "éducation", "education", "canicule"] },
  ];

  return rules.find((rule) => rule.keywords.some((keyword) => text.includes(keyword)))?.category ?? fallback ?? "france";
}

export function assignEditorialBadge(item: RawRssItem, category: CategorySlug): EditorialBadge | undefined {
  const title = item.sourceTitle.toLocaleLowerCase("fr-FR");

  if (title.includes("direct") || title.includes("live")) return "En direct";
  if (title.includes("urgent") || title.includes("alerte")) return "Flash";
  if (category === "tech" || title.includes("analyse")) return "Analyse";

  const ageHours = (NOW - new Date(item.publishedAt).getTime()) / 3_600_000;
  return ageHours <= 2 ? "Nouveau" : undefined;
}

export function normalizeRawRssItem(item: RawRssItem): Pick<Article, "title" | "excerpt" | "category" | "sourceName" | "sourceUrl" | "publishedAt" | "status" | "badge" | "score"> {
  const title = cleanRssText(item.sourceTitle);
  const excerpt = cleanRssText(item.description).split(". ").slice(0, 2).join(". ").slice(0, 180);
  const category = inferCategoryFromText(title, excerpt, item.estimatedCategory);

  return {
    title,
    excerpt,
    category,
    sourceName: item.sourceName,
    sourceUrl: item.link,
    publishedAt: item.publishedAt,
    status: "draft",
    badge: assignEditorialBadge(item, category),
    score: undefined,
  };
}
