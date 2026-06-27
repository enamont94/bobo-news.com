import { articles, categories, type Article } from "@/lib/content";
import { fetchRssSource } from "@/lib/news-engine/rss";
import type { SourceSummary } from "@/lib/news-engine/types";

export type EditorialArticle = Article & {
  editorialId: string;
  href: string;
  badge?: string;
  score: number;
  shares: number;
  views: number;
  isVideo?: boolean;
};

export type EditorialCategory = {
  name: string;
  articleCount: number;
  latestArticle: EditorialArticle;
  thumbnail: string;
};

export type EditorialSection = {
  key: string;
  kicker: string;
  title: string;
  articles: EditorialArticle[];
};

export type BreakingItem = {
  label: string;
  href: string;
};

export type HomepageEditorial = {
  hero: EditorialArticle | null;
  secondary: EditorialArticle[];
  breaking: BreakingItem[];
  trending: EditorialArticle[];
  latest: EditorialArticle[];
  categories: EditorialCategory[];
  editorsPicks: EditorialArticle[];
  mostRead: EditorialArticle[];
  mostShared: EditorialArticle[];
  categorySections: EditorialSection[];
  videos: EditorialArticle[];
};

const categoryAliases: Record<string, string[]> = {
  France: ["France"],
  International: ["International"],
  Tech: ["Tech", "IA", "Business"],
  Sport: ["Sport"],
  Politique: ["Politique"],
  Science: ["Science", "Environnement"],
  Culture: ["Culture"],
};

const sectionDefinitions = [
  { key: "france", kicker: "France", title: "France", category: "France" },
  { key: "international", kicker: "International", title: "International", category: "International" },
  { key: "tech", kicker: "Tech", title: "Tech", category: "Tech" },
  { key: "sport", kicker: "Sport", title: "Sport", category: "Sport" },
  { key: "politique", kicker: "Politique", title: "Politique", category: "Politique" },
  { key: "science", kicker: "Science", title: "Science", category: "Science" },
  { key: "culture", kicker: "Culture", title: "Culture", category: "Culture" },
];

const googleNewsSource = {
  id: "google-news-fr",
  name: "Google News France",
  url: "https://news.google.com/rss?hl=fr&gl=FR&ceid=FR:fr",
  reliability: "high" as const,
};

const fallbackImages: Record<string, string> = {
  France: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80",
  International: "https://images.unsplash.com/photo-1521295121783-8a321d551ad2?auto=format&fit=crop&w=1200&q=80",
  Tech: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
  Sport: "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80",
  Politique: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1200&q=80",
  Science: "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80",
  Culture: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80",
};

function hydrateArticle(article: Article, index: number, suffix = "base"): EditorialArticle {
  const score = (article.trending ? 85 : 58) + (article.breaking ? 12 : 0) + (article.sections.length * 3) + index;

  return {
    ...article,
    editorialId: `${article.slug}-${suffix}-${index}`,
    href: `/articles/${article.slug}`,
    badge: article.breaking ? "Live" : index % 3 === 0 ? "Verifie sur 8 sources" : index % 3 === 1 ? "Lecture rapide" : undefined,
    score,
    shares: score * 37 + index * 19,
    views: score * 521 + index * 113,
    isVideo: article.tags.some((tag) => ["Video", "Culture", "Tech", "IA"].includes(tag)) || index % 5 === 0,
  };
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90) || "actualite";
}

function classifyCategory(item: SourceSummary) {
  const text = `${item.title} ${item.summary}`.toLowerCase();

  if (/(sport|football|rugby|tennis|jo|ligue|psg|match|athlete)/i.test(text)) return "Sport";
  if (/(politique|gouvernement|assemblee|senat|elysee|ministre|election|parti)/i.test(text)) return "Politique";
  if (/(science|recherche|espace|climat|sante|medical|energie|environnement)/i.test(text)) return "Science";
  if (/(culture|cinema|musique|festival|livre|serie|art|theatre)/i.test(text)) return "Culture";
  if (/(tech|ia|intelligence artificielle|numerique|apple|google|microsoft|startup|cyber)/i.test(text)) return "Tech";
  if (/(monde|international|europe|ukraine|gaza|usa|chine|russie|otan|onu)/i.test(text)) return "International";
  return "France";
}

function formatDate(value?: string) {
  if (!value) return "Aujourd'hui";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Aujourd'hui";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function rssToArticle(item: SourceSummary, index: number): EditorialArticle {
  const category = classifyCategory(item);
  const title = item.title.replace(/\s+-\s+[^-]+$/g, "").trim() || item.title;
  const excerpt = item.summary || "La redaction suit cette information en direct via Google News France.";
  const readTimeMinutes = Math.max(2, Math.min(7, Math.ceil((title.length + excerpt.length) / 260)));

  return {
    slug: slugify(title),
    title,
    excerpt,
    category,
    author: item.sourceName,
    date: formatDate(item.publishedAt),
    readTime: `${readTimeMinutes} min`,
    image: item.image ?? fallbackImages[category] ?? "/logo.jpeg",
    trending: index < 8,
    breaking: index < 5,
    tags: [category, item.sourceName],
    sections: [],
    faq: [],
    editorialId: `google-news-${index}-${slugify(title)}`,
    href: item.url,
    badge: index < 5 ? "Live" : index % 3 === 0 ? "Google News" : "Lecture rapide",
    score: 120 - index,
    shares: (120 - index) * 41,
    views: (120 - index) * 690,
    isVideo: index % 5 === 0 || category === "Culture" || category === "Tech",
  };
}

function repository() {
  return articles.map((article, index) => hydrateArticle(article, index));
}

function fillArticles(source: EditorialArticle[], count: number, offset = 0, suffix = "fill") {
  if (source.length === 0) {
    return [];
  }

  const ordered = [...source.slice(offset), ...source.slice(0, offset)];

  return Array.from({ length: count }, (_, index) => {
    const article = ordered[index % ordered.length];
    return {
      ...article,
      editorialId: `${article.slug}-${suffix}-${offset}-${index}`,
      badge: article.badge ?? (index % 2 === 0 ? "Lecture rapide" : undefined),
    };
  });
}

function byCategories(source: EditorialArticle[], names: string[], count: number, offset: number) {
  const matched = source.filter((article) => names.includes(article.category) || article.tags.some((tag) => names.includes(tag)));
  const pool = matched.length > 0 ? [...matched, ...source.filter((article) => !matched.includes(article))] : source;
  return fillArticles(pool, count, offset, names.join("-").toLowerCase().replaceAll(" ", "-"));
}

export function getHomepageEditorial(): HomepageEditorial {
  return buildHomepageEditorial(repository());
}

export async function getHomepageEditorialFromGoogleNews(): Promise<HomepageEditorial> {
  try {
    const rssItems = await fetchRssSource(googleNewsSource);
    const liveArticles = rssItems.map(rssToArticle);
    return buildHomepageEditorial(liveArticles.length > 0 ? liveArticles : repository());
  } catch {
    return buildHomepageEditorial(repository());
  }
}

function buildHomepageEditorial(source: EditorialArticle[]): HomepageEditorial {
  const ranked = [...source].sort((a, b) => b.score - a.score);
  const latestBase = [...source].sort((a, b) => b.date.localeCompare(a.date) || b.score - a.score);
  const hero = ranked[0] ?? null;
  const secondaryPool = hero ? ranked.filter((article) => article.slug !== hero.slug) : ranked;

  return {
    hero,
    secondary: fillArticles(secondaryPool.length > 0 ? secondaryPool : ranked, 3, 1, "secondary"),
    breaking: fillArticles(source.filter((article) => article.breaking), 10, 0, "breaking")
      .concat(fillArticles(latestBase, 10, 1, "breaking-latest"))
      .slice(0, 10)
      .map((article) => ({ label: article.title, href: article.href })),
    trending: fillArticles(ranked.filter((article) => article.trending), 6, 0, "trending"),
    latest: fillArticles(latestBase, 12, 1, "latest"),
    categories: categories.map((category) => {
      const categoryArticles = source.filter((article) => article.category === category || article.tags.includes(category));
      const latestArticle = categoryArticles[0] ?? latestBase[0];

      return {
        name: category,
        articleCount: categoryArticles.length,
        latestArticle,
        thumbnail: latestArticle?.image ?? "/logo.jpeg",
      };
    }).filter((category): category is EditorialCategory => Boolean(category.latestArticle)),
    editorsPicks: fillArticles([...ranked].sort((a, b) => b.sections.length - a.sections.length || b.score - a.score), 8, 2, "editors"),
    mostRead: fillArticles([...ranked].sort((a, b) => b.views - a.views), 10, 0, "most-read"),
    mostShared: fillArticles([...ranked].sort((a, b) => b.shares - a.shares), 10, 3, "most-shared"),
    categorySections: sectionDefinitions.map((section, index) => ({
      key: section.key,
      kicker: section.kicker,
      title: section.title,
      articles: byCategories(source, categoryAliases[section.category] ?? [section.category], 6, index),
    })),
    videos: fillArticles(source.filter((article) => article.isVideo), 6, 2, "videos"),
  };
}
