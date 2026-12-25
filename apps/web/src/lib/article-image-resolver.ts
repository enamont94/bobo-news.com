import { getEditorialImageTheme } from "@/lib/editorial-theme";
import type { Article, ArticleImageKind } from "@/lib/types";

export type ImageResolution = {
  imageUrl: string | null;
  imageAlt: string;
  imageCredit?: string;
  imageSource?: string;
  imageKind: ArticleImageKind;
  imageTheme: string;
  confidence: number;
  candidates?: string[];
  provider?: "rss" | "opengraph" | "google-playwright" | "local" | "fallback";
};

type ArticleForResolution = Pick<Article, "id" | "slug" | "title" | "category" | "tags" | "sourceName" | "sourceUrl" | "imageUrl" | "imageAlt" | "imageCredit" | "imageSource" | "imageKind"> & { excerpt?: string };

// ── Helpers ──────────────────────────────────────────

// ── Public API ───────────────────────────────────────

export function validateCandidateImage(image: { url: string; width?: number; height?: number; alt?: string }): boolean {
  if (!image.url || !/^https:\/\//i.test(image.url)) {
    return false;
  }

  const BLOCKED_PATTERNS = [
    /logo/i,
    /favicon/i,
    /icon/i,
    /pixel/i,
    /tracking/i,
    /spacer/i,
    /blank/i,
    /placeholder/i,
    /banner/i,
    /badge/i,
    /avatar/i,
    /profile/i,
    /author/i,
    /button/i,
    /sprite/i,
    /loading/i,
    /ad[s]?\b/i,
    /advertisement/i,
    /publicite/i,
    /watermark/i,
    /stock/i,
    /shutterstock/i,
    /getty/i,
    /istock/i,
    /vector/i,
    /illustration/i,
    /graphic/i
  ];

  if (BLOCKED_PATTERNS.some(p => p.test(image.url) || (image.alt && p.test(image.alt)))) {
    return false;
  }

  const width = image.width ?? 800;
  const height = image.height ?? 600;

  if (width < 400 || height < 300) {
    return false;
  }

  const ratio = width / height;
  if (ratio < 1.1) {
    return false;
  }

  return true;
}

export function buildImageSearchQuery(article: Pick<Article, "title" | "category" | "tags" | "sourceName" | "excerpt">): string {
  const theme = getEditorialImageTheme({
    title: article.title,
    tags: article.tags,
    category: article.category,
    sourceName: article.sourceName,
    excerpt: article.excerpt,
  });

  const themePrompts: Record<string, string> = {
    nato: "NATO summit defense spending Europe diplomacy flags meeting",
    defense: "defense spending military flags meeting summit parliament",
    diplomacy: "diplomacy summit international flags negotiation meeting conference",
    ukraine: "Ukraine Kyiv city streets emergency services",
    war: "military war conflict combat vehicle smoke flags",
    "middle-east": "Middle East city streets flags conflict diplomacy",
    international: "international flags globe map diplomacy world summit",
    politics: "parliament hemicycle government politician conference press",
    "social-dialogue": "social dialogue unions government unions meeting",
    "pension-reform": "French pension reform government unions protest meeting",
    budget: "government budget finance papers minister building",
    economy: "economy finance market building stock trade office",
    health: "healthcare hospital laboratory medical research doctors",
    education: "school university classroom books students learning",
    justice: "courtroom justice scales law judge gavel court",
    weather: "weather sky forecast rain storm sun clouds",
    heatwave: "France heatwave city summer weather sun alert",
    cybersecurity: "cybersecurity computer hacking security server room network",
    ai: "artificial intelligence data center server room technology chip",
    "data-center": "data center server room technology servers cables",
    sport: "sports athletics arena competition track runner",
    football: "football stadium match lights field team training",
    science: "science research laboratory experiment microscope adn",
    space: "space exploration rocket launch satellite stars planet",
    climate: "climate environment nature green energy emissions co2",
    culture: "art gallery museum painting exhibition culture",
    cinema: "cinema hall movie screen camera film theater",
    music: "music concert stage instrument singer band performance",
    generic: "news reporter camera microphone press conference room"
  };

  const themeKeywords = theme ? (themePrompts[theme] ?? "") : "";
  
  const cleanTitle = (article.title ?? "")
    .replace(/[^\w\s\d]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 3 && !/^(avec|pour|dans|plus|sous|dans|sans|mais|donc|comme|bobo|news|rubrique|actualité|actualités|rubriques|rubrique|rubrique)$/i.test(w))
    .slice(0, 5)
    .join(" ");

  return `${cleanTitle} ${themeKeywords}`.trim().slice(0, 150);
}

export async function resolveBestArticleImage(
  article: ArticleForResolution,
  options?: { forceSearch?: boolean },
): Promise<ImageResolution> {
  const category = article.category;
  const imageUrl = normalizeArticleImageUrl(article.imageUrl);
  const theme = getEditorialImageTheme({
    title: article.title,
    tags: article.tags,
    slug: article.slug,
    category,
    sourceName: article.sourceName,
    excerpt: article.excerpt,
  }) || "generic";
  const altBase = article.imageAlt?.trim() || article.title || `Illustration éditoriale pour ${category}`;

  // 1. Recherche d'abord une image proche du titre et des tags.
  // On ne reprend ni l'OpenGraph ni la photo du flux source de l'article.
  try {
    const { searchArticleImage } = await import("./server/image-search");
    const result = await searchArticleImage(article.title);
    if (result && result.url && validateCandidateImage(result)) {
      return {
        imageUrl: result.url,
        imageAlt: article.title || altBase,
        imageCredit: result.credit,
        imageSource: result.source,
        imageKind: "specific",
        imageTheme: theme,
        confidence: 85,
        provider: result.source,
        candidates: result.candidates,
      };
    }
  } catch (e) {
    console.error("[Image Search Error]", e);
  }

  // 2. Une image locale déjà sélectionnée peut être conservée.
  if (!options?.forceSearch && imageUrl && (article.imageKind === "generated" || article.imageKind === "stock" || article.imageKind === "specific")) {
    const isLocal = imageUrl.startsWith("/") || imageUrl.includes("localhost") || imageUrl.includes("bobo-news.com");
    return {
      imageUrl,
      imageAlt: altBase,
      imageCredit: article.imageCredit,
      imageSource: article.imageSource || (isLocal ? "local" : "source"),
      imageKind: (article.imageKind as ArticleImageKind) || (isLocal ? "specific" : "source"),
      imageTheme: theme,
      confidence: 100,
      provider: isLocal ? "local" : "rss",
    };
  }

  // Aucun stock local ne doit être présenté comme une image trouvée.
  return {
    imageUrl: null,
    imageAlt: altBase,
    imageKind: "fallback",
    imageTheme: theme,
    confidence: 0,
    provider: "fallback",
  };
}

function normalizeArticleImageUrl(src?: string) {
  const trimmed = src?.trim();
  if (!trimmed) return undefined;
  if (/\/(?:logo|favicon)(?:[._/-]|$)/i.test(trimmed) || /(?:^|[._/-])(?:pixel|tracking|spacer|blank)(?:[._/-]|$)/i.test(trimmed)) return undefined;
  if (/^http:\/\//i.test(trimmed)) return trimmed.replace(/^http:/i, "https:");
  if (trimmed.startsWith("data:image/")) return undefined;
  if (trimmed.startsWith("https://") || trimmed.startsWith("/")) return trimmed;
  return undefined;
}
