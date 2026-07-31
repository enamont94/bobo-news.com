import { getFallbacksForCategory, type ArticleFallbackImage } from "@/data/image-fallbacks";
import { getEditorialImageTheme } from "@/lib/editorial-theme";
import { getLocalEditorialImage } from "@/lib/article-image-resolver";
import type { Article, ArticleImageKind, CategorySlug } from "@/lib/types";

export type ArticleImageRatio = "hero" | "featured" | "card" | "related" | "inline" | "thumbnail";

export type ResolvedArticleImage = {
  src: string;
  alt: string;
  category: CategorySlug;
  imageKind: ArticleImageKind;
  imageCredit?: string;
  imageSource?: string;
  isFallback: boolean;
  fallback?: ArticleFallbackImage;
};

/**
 * Resolves a collection in display order while preventing the same visual
 * from being assigned to two articles. When source images collide, the next
 * category illustration is selected deterministically.
 */
export function getUniqueArticleImages(articles: Article[]): Article[] {
  const used = new Set<string>();

  return articles.map((article) => {
    const resolved = getArticleImage(article);
    const candidates = [
      { src: resolved.src, alt: resolved.alt, credit: resolved.imageCredit },
      ...getFallbacksForCategory(article.category).map((fallback) => ({
        src: fallback.imageUrl,
        alt: fallback.alt,
        credit: fallback.credit,
      })),
    ];
    const selected = candidates.find((candidate) => !used.has(normalizeImageKey(candidate.src))) ?? candidates[0];
    used.add(normalizeImageKey(selected.src));

    if (selected.src === article.imageUrl && selected.alt === article.imageAlt) {
      return article;
    }

    return {
      ...article,
      imageUrl: selected.src,
      imageAlt: selected.alt,
      imageCredit: selected.credit ?? article.imageCredit,
      imageSource: selected.src.startsWith("data:image/") ? "editorial-illustration" : article.imageSource,
      imageKind: "specific",
    };
  });
}

type ArticleImageInput = Pick<Article, "id" | "slug" | "title" | "category" | "tags" | "imageUrl" | "imageAlt" | "imageCredit" | "imageSource" | "imageKind">;

const allowedImageKinds: ArticleImageKind[] = ["specific", "source", "stock", "generated", "fallback"];

/**
 * Domaines médias tiers INTERDITS pour le hotlinking côté frontend.
 */
// Cette liste doit rester alignee avec apps/worker/src/media/image-search.ts (BLOCKED_IMAGE_DOMAINS)
// et image-resolver.ts (MEDIA_WITH_LOGO_PATTERNS) : un domaine que le worker refuse de sourcer
// ne doit jamais pouvoir s'afficher cote web (et inversement), sous peine d'incoherence entre pages.
const BLOCKED_IMAGE_DOMAINS = new Set([
  "lemonde.fr",
  "liberation.fr",
  "lefigaro.fr",
  "lexpress.fr",
  "lepoint.fr",
  "lobs.fr",
  "radiofrance.fr",
  "tf1info.fr",
  "tf1.fr",
  "cnews.fr",
  "20minutes.fr",
  "actu.fr",
  "ouest-france.fr",
  "sudouest.fr",
  "parismatch.com",
  "gala.fr",
  "nytimes.com",
  "bbc.com",
  "cnn.com",
  "reuters.com",
  "france24.com",
  "francetv.info",
  "francetv.fr",
  "francetvinfo.fr",
  "lci.fr",
  "lacroix.com",
  "mediapart.fr",
  "lesechos.fr",
  "latribune.fr",
  "europe1.fr",
  "rtl.fr",
  "franceinter.fr",
  "youtube.com",
  "ytimg.com",
  "dailymotion.com",
  "instagram.com",
  "facebook.com",
  "x.com",
  "twitter.com",
]);

function isImageDomainBlocked(imageUrl: string): boolean {
  try {
    const url = new URL(imageUrl);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    for (const blocked of BLOCKED_IMAGE_DOMAINS) {
      if (hostname === blocked || hostname.endsWith(`.${blocked}`)) {
        return true;
      }
    }
  } catch {
    // If URL parsing fails, don't block
  }
  return false;
}

export function getArticleImage(article: ArticleImageInput): ResolvedArticleImage {
  const category = article.category;
  const normalizedKind = normalizeArticleImageKind(article.imageKind, Boolean(article.imageUrl));
  const imageUrl = normalizeArticleImageUrl(article.imageUrl);

  // Une image stock/générée déjà résolue par la recherche est propre à l'article.
  // Une image marquée source/RSS est ignorée et bascule vers le fallback local.
  const isArticleSpecificImage = Boolean(imageUrl) && ["stock", "specific", "generated"].includes(normalizedKind);
  if (isArticleSpecificImage && imageUrl) {
    return {
      src: imageUrl,
      alt: getImageAlt(article, normalizedKind),
      category,
      imageKind: normalizedKind,
      imageCredit: getImageCredit(normalizedKind, article.imageCredit),
      imageSource: article.imageSource,
      isFallback: false,
    };
  }

  const localStock = getLocalEditorialImage(article);

  if (localStock) {
    return {
      src: localStock.imageUrl,
      alt: article.imageAlt?.trim() || localStock.alt || `Illustration editoriale pour ${category}`,
      category,
      imageKind: "stock",
      imageCredit: localStock.credit,
      imageSource: "stock",
      isFallback: false,
      fallback: localStock,
    };
  }

  const fallback = getFallbackImageForArticle(article);

  return {
    src: fallback.imageUrl,
    alt: article.imageAlt?.trim() || fallback.alt || `Illustration editoriale pour ${category}`,
    category,
    imageKind: "fallback",
    imageCredit: undefined,
    imageSource: "fallback",
    isFallback: true,
    fallback,
  };
}

export function getFallbackImageForArticle(
  article: Pick<ArticleImageInput, "id" | "slug" | "title" | "category" | "tags"> & { sourceName?: string },
): ArticleFallbackImage {
  const fallbacks = getFallbacksForCategory(article.category);
  const seed = getArticleImageSeed(article);
  const hash = stableHash(seed);

  // 1. On tente de coller au thème réel du sujet (OTAN -> defense, etc.).
  const theme = getEditorialImageTheme({
    title: article.title,
    tags: article.tags,
    slug: article.slug,
    category: article.category,
    sourceName: article.sourceName,
  });

  if (theme) {
    const themed = fallbacks.filter((fallback) => fallback.themes.includes(theme));
    if (themed.length) {
      return themed[hash % themed.length] ?? themed[0];
    }
  }

  // 2. Sinon, variante déterministe pour éviter la répétition dans une catégorie.
  return fallbacks[hash % fallbacks.length] ?? fallbacks[0];
}

export function normalizeArticleImageKind(value?: string, hasImage = false): ArticleImageKind {
  const normalized = value?.trim().toLowerCase();

  if (!normalized) {
    return hasImage ? "source" : "fallback";
  }

  if (normalized === "rss" || normalized === "opengraph") {
    return "source";
  }

  if (normalized === "manual" || normalized === "licensed") {
    return hasImage ? "specific" : "fallback";
  }

  if ((allowedImageKinds as string[]).includes(normalized)) {
    return normalized as ArticleImageKind;
  }

  return hasImage ? "source" : "fallback";
}

export function isValidArticleImageUrl(src?: string) {
  return Boolean(normalizeArticleImageUrl(src));
}

export function normalizeArticleImageUrl(src?: string) {
  const trimmed = src?.trim();

  if (!trimmed) {
    return undefined;
  }

  if (/\/(?:logo|favicon)(?:[._/-]|$)/i.test(trimmed) || /(?:^|[._/-])(?:pixel|tracking|spacer|blank)(?:[._/-]|$)/i.test(trimmed)) {
    return undefined;
  }

  if (/^http:\/\//i.test(trimmed)) {
    const httpsVersion = trimmed.replace(/^http:/i, "https:");
    // Bloquer les domaines médias tiers
    if (isImageDomainBlocked(httpsVersion)) {
      return undefined;
    }
    return httpsVersion;
  }

  if (trimmed.startsWith("data:image/svg+xml")) {
    return undefined;
  }

  if (trimmed.startsWith("https://")) {
    // Bloquer les domaines médias tiers
    if (isImageDomainBlocked(trimmed)) {
      return undefined;
    }
    return trimmed;
  }

  if (trimmed.startsWith("/") || trimmed.startsWith("data:image/")) {
    return trimmed;
  }

  return undefined;
}

export function getArticleImageSeed(article: Pick<ArticleImageInput, "id" | "slug" | "title" | "category" | "tags">) {
  return [article.id, article.slug, article.category, ...(article.tags ?? []), article.title].filter(Boolean).join("|");
}

export function stableHash(value: string) {
  let hash = 0;

  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }

  return Math.abs(hash);
}

export function debugArticleImageResolution(article: ArticleImageInput & { sourceName?: string }) {
  if (typeof process !== "undefined" && process.env.NODE_ENV !== "production") {
    const imageUrl = normalizeArticleImageUrl(article.imageUrl);
    const resolved = getArticleImage(article as ArticleImageInput);
    const reason = !article.imageUrl
      ? "NO_IMAGE_URL"
      : !imageUrl
        ? "INVALID_URL"
        : resolved.isFallback
          ? "FALLBACK_USED"
          : "IMAGE_OK";

    console.log("[ImageDebug]", {
      slug: article.slug,
      title: article.title,
      apiImageUrl: article.imageUrl,
      imageKind: article.imageKind,
      hasImageUrl: Boolean(article.imageUrl),
      isValidUrl: Boolean(imageUrl),
      selectedImage: resolved.src,
      selectedKind: resolved.imageKind,
      selectedSource: resolved.imageSource,
      fallbackUsed: resolved.isFallback,
      fallbackReason: reason,
    });
  }
}

function getImageAlt(article: ArticleImageInput, imageKind: ArticleImageKind) {
  const explicitAlt = article.imageAlt?.trim();

  if (explicitAlt) {
    return explicitAlt;
  }

  if (imageKind === "generated" || imageKind === "fallback") {
    return `Illustration editoriale pour ${article.category}`;
  }

  return article.title;
}

function getImageCredit(imageKind: ArticleImageKind, imageCredit?: string) {
  if (imageCredit?.trim()) {
    return imageCredit.trim();
  }

  if (imageKind === "generated") {
    return "Illustration generee par IA";
  }

  return undefined;
}

function normalizeImageKey(value: string) {
  try {
    return new URL(value, "https://bobo-news.com").toString().replace(/[?&](?:w|width|h|height)=\d+/gi, "").toLowerCase();
  } catch {
    return value.trim().toLowerCase();
  }
}
