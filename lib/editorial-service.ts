import { articles, categories, type Article } from "@/lib/content";
import { fetchRssSource } from "@/lib/news-engine/rss";
import type { SourceSummary } from "@/lib/news-engine/types";
import { cleanArticleText, createCleanExcerpt } from "@/lib/text";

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
  France:        ["France"],
  International: ["International"],
  Tech:          ["Tech"],
  Sport:         ["Sport"],
  Politique:     ["Politique"],
  Science:       ["Science"],
  Culture:       ["Culture"],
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
  const title = cleanArticleText(article.title);
  const excerpt = createCleanExcerpt(title, article.excerpt);

  return {
    ...article,
    title,
    excerpt,
    author: cleanArticleText(article.author),
    tags: article.tags.map(cleanArticleText),
    category: cleanArticleText(article.category),
    editorialId: `${article.slug}-${suffix}-${index}`,
    href: `/articles/${article.slug}`,
    badge: article.breaking ? "Live" : index % 3 === 0 ? "Vérifié sur 8 sources" : index % 3 === 1 ? "Lecture rapide" : undefined,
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
    .slice(0, 90) || "actualité";
}

const CLASSIFY_RULES: { category: string; terms: [string, number][] }[] = [
  { category: "Sport", terms: [["football",10],["rugby",10],["tennis",10],["natation",10],["cyclisme",10],["athlétisme",10],["basket",10],["handball",10],["ski",10],["boxe",10],["f1",10],["formule 1",10],["ligue 1",10],["ligue des champions",10],["coupe du monde",10],["jeux olympiques",10],["jo ",8],["psg",10],["mbappé",10],["marchand",8],["transfert",7],["mercato",10],["match",5],["victoire",4],["champion",5],["athlète",8],["sportif",8],["compétition",5],["tournoi",7],["médaille",7],["podium",8],["record du monde",8],["sport",8]] },
  { category: "Tech", terms: [["intelligence artificielle",10],["ia générative",10],["chatgpt",10],["openai",10],["mistral",10],["anthropic",10],["gemini",10],["llm",10],["nvidia",10],["iphone",10],["android",10],["startup",9],["levée de fonds",8],["cyberattaque",10],["ransomware",10],["piratage",9],["numérique",7],["algorithme",8],["cloud",8],["5g",9],["bitcoin",9],["blockchain",9],["cryptomonnaie",9],["robotique",9],["technologie",7],["logiciel",7],["apple",8],["microsoft",8],["google",7],["meta",7],["tesla",8],["tech",8]] },
  { category: "Science", terms: [["recherche scientifique",10],["découverte scientifique",10],["nasa",10],["esa",10],["james webb",10],["exoplanète",10],["santé",8],["médecine",9],["hôpital",7],["vaccin",10],["épidémie",9],["pandémie",9],["cancer",9],["maladie",7],["réchauffement climatique",10],["giec",10],["biodiversité",9],["énergie renouvelable",8],["nucléaire",7],["génétique",9],["adn",9],["science",8],["chercheur",7],["laboratoire",8],["espace",7]] },
  { category: "Culture", terms: [["cinéma",10],["césar",9],["oscar",9],["festival de cannes",10],["palme d'or",10],["musique",9],["concert",8],["grammy",9],["roman",8],["prix littéraire",9],["goncourt",10],["netflix",9],["disney+",9],["streaming",7],["exposition",8],["musée",9],["louvre",10],["théâtre",9],["opéra",9],["fashion week",10],["jeux vidéo",10],["gaming",9],["culture",8],["film",7],["série",7],["art",6]] },
  { category: "Politique", terms: [["macron",10],["premier ministre",10],["gouvernement",9],["ministre",8],["assemblée nationale",10],["sénat",10],["parlement",9],["député",9],["élection",10],["vote",8],["référendum",10],["rn",8],["lfi",8],["extrême droite",9],["réforme",7],["loi",6],["constitution",9],["présidentielle",10],["législatives",10],["élysée",10],["matignon",10],["politique",9]] },
  { category: "International", terms: [["ukraine",10],["russie",9],["poutine",10],["zelensky",10],["guerre",8],["gaza",10],["israël",10],["hamas",10],["iran",9],["usa",9],["états-unis",9],["trump",10],["biden",10],["chine",9],["xi jinping",10],["taiwan",10],["otan",10],["onu",9],["union européenne",9],["g7",9],["diplomatie",9],["sanctions",8],["géopolitique",9],["international",9],["moyen-orient",9]] },
  { category: "France", terms: [["économie française",10],["inflation",8],["pouvoir d'achat",9],["chômage",8],["smic",9],["retraite",9],["cac 40",10],["bourse de paris",10],["impôt",8],["budget",7],["déficit",8],["logement",8],["immobilier",8],["sncf",9],["ratp",9],["grève",7],["syndicat",8],["paris",5],["lyon",7],["marseille",7],["bordeaux",7],["toulouse",7],["île-de-france",8],["mairie",7],["préfet",8],["tribunal",7],["procès",7],["société française",8]] },
];

function classifyCategory(item: SourceSummary): string {
  const text = `${item.title} ${item.summary}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

  let best = "France";
  let bestScore = 0;

  for (const { category, terms } of CLASSIFY_RULES) {
    let score = 0;
    for (const [kw, w] of terms) {
      if (text.includes(kw.normalize("NFD").replace(/[̀-ͯ]/g, ""))) score += w;
    }
    if (score > bestScore) { bestScore = score; best = category; }
  }

  return best;
}

function formatDate(value?: string) {
  if (!value) return "Aujourd'hui";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Aujourd'hui";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function rssToArticle(item: SourceSummary, index: number): EditorialArticle {
  const category = classifyCategory(item);
  const title = cleanArticleText(item.title.replace(/\s+-\s+[^-]+$/g, "")) || cleanArticleText(item.title);
  const excerpt = createCleanExcerpt(
    title,
    item.summary,
    "La rédaction suit cette information via Google News France, en croisant les sources disponibles avant de publier un résumé plus complet.",
  );
  const sourceName = cleanArticleText(item.sourceName);
  const readTimeMinutes = Math.max(2, Math.min(7, Math.ceil((title.length + excerpt.length) / 260)));

  return {
    slug: slugify(title),
    title,
    excerpt,
    category,
    author: sourceName,
    date: formatDate(item.publishedAt),
    readTime: `${readTimeMinutes} min`,
    image: item.image ?? fallbackImages[category] ?? "/logo.jpeg",
    trending: index < 8,
    breaking: index < 5,
    tags: [category, sourceName],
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

function uniqueArticles(source: EditorialArticle[]) {
  const seen = new Set<string>();

  return source.filter((article) => {
    const key = cleanArticleText(article.title).toLowerCase() || article.slug || article.href;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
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
  const cleanedSource = uniqueArticles(source.map((article) => ({
    ...article,
    title: cleanArticleText(article.title),
    excerpt: createCleanExcerpt(article.title, article.excerpt),
    author: cleanArticleText(article.author),
    badge: article.badge ? cleanArticleText(article.badge) : undefined,
    category: cleanArticleText(article.category),
    tags: article.tags.map(cleanArticleText),
  })));
  const ranked = [...cleanedSource].sort((a, b) => b.score - a.score);
  const latestBase = [...cleanedSource].sort((a, b) => b.date.localeCompare(a.date) || b.score - a.score);
  const hero = ranked[0] ?? null;
  const secondaryPool = hero ? ranked.filter((article) => article.slug !== hero.slug) : ranked;

  return {
    hero,
    secondary: fillArticles(secondaryPool.length > 0 ? secondaryPool : ranked, 3, 1, "secondary"),
    breaking: uniqueArticles(cleanedSource.filter((article) => article.breaking).concat(latestBase))
      .slice(0, 10)
      .map((article) => ({ label: article.title, href: article.href })),
    trending: uniqueArticles(ranked.filter((article) => article.trending)).slice(0, 6),
    latest: uniqueArticles(latestBase).slice(0, 12),
    categories: categories.map((category) => {
      const categoryArticles = cleanedSource.filter((article) => article.category === category || article.tags.includes(category));
      const latestArticle = categoryArticles[0] ?? latestBase[0];

      return {
        name: category,
        articleCount: categoryArticles.length,
        latestArticle,
        thumbnail: latestArticle?.image ?? "/logo.jpeg",
      };
    }).filter((category): category is EditorialCategory => Boolean(category.latestArticle)),
    editorsPicks: uniqueArticles([...ranked].sort((a, b) => b.sections.length - a.sections.length || b.score - a.score)).slice(0, 8),
    mostRead: fillArticles([...ranked].sort((a, b) => b.views - a.views), 10, 0, "most-read"),
    mostShared: fillArticles([...ranked].sort((a, b) => b.shares - a.shares), 10, 3, "most-shared"),
    categorySections: sectionDefinitions.map((section, index) => ({
      key: section.key,
      kicker: section.kicker,
      title: section.title,
      articles: byCategories(cleanedSource, categoryAliases[section.category] ?? [section.category], 6, index),
    })),
    videos: fillArticles(cleanedSource.filter((article) => article.isVideo), 6, 2, "videos"),
  };
}
