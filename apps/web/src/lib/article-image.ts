import { isGeneratedImageUrl } from "@/lib/generated-image";
import type { Article, ArticleImageKind, CategorySlug } from "@/lib/types";

export type ArticleImageRatio = "hero" | "featured" | "card" | "related" | "inline" | "thumbnail";

export type ResolvedArticleImage = {
  src: string;
  alt: string;
  category: CategorySlug;
  imageKind: ArticleImageKind;
  imageCredit?: string;
  imageSource?: string;
};

type ArticleImageInput = Pick<Article, "id" | "slug" | "title" | "category" | "tags" | "imageUrl" | "imageAlt" | "imageCredit" | "imageSource" | "imageKind">;

const allowedImageKinds: ArticleImageKind[] = ["specific", "source", "stock", "generated", "fallback", "serper", "openverse", "google-playwright", "google-cse", "unsplash", "pexels", "wikimedia", "editorial"];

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

/**
 * Image propre à l'article, ou `null`. Jamais d'image de remplacement tirée de
 * la rubrique ou d'un thème : mieux vaut aucun visuel qu'un visuel sans rapport.
 */
export function getArticleImage(article: ArticleImageInput): ResolvedArticleImage | null {
  const category = article.category;
  const normalizedKind = normalizeArticleImageKind(article.imageKind, Boolean(article.imageUrl));
  const imageUrl = normalizeArticleImageUrl(article.imageUrl);

  const isArticleSpecificImage = Boolean(imageUrl) && ["specific", "source", "opengraph", "wikimedia", "openverse", "pexels", "unsplash", "google-cse", "google-playwright", "generated", "stock"].includes(normalizedKind);
  if (isArticleSpecificImage && imageUrl) {
    return {
      src: imageUrl,
      alt: getImageAlt(article, normalizedKind),
      category,
      imageKind: normalizedKind,
      imageCredit: getImageCredit(normalizedKind, article.imageCredit),
      imageSource: article.imageSource,
    };
  }

  return null;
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

/**
 * Visuel portant la signature Bobo News (logo en haut à gauche, rubrique en
 * haut à droite) : photo marquée par le Worker, ou illustration générée. Il doit
 * être affiché en entier, jamais recadré, pour que les deux pastilles restent
 * visibles quel que soit le format du cadre.
 */
export function isBrandedVisualUrl(src?: string | null) {
  return Boolean(src && (isGeneratedImageUrl(src) || /\/branded-v\d+-[a-z]+-[0-9a-f]{16}\.webp(?:\?.*)?$/i.test(src)));
}

export function isValidArticleImageUrl(src?: string) {
  return Boolean(normalizeArticleImageUrl(src));
}

export function normalizeArticleImageUrl(src?: string) {
  const trimmed = src?.trim();

  if (!trimmed) {
    return undefined;
  }

  // Ancien visuel générique à pictogramme : l'article s'affiche sans image.
  if (/\/editorial-[0-9a-f]{16}\.svg(?:\?.*)?$/i.test(trimmed)) return undefined;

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

  if (trimmed.startsWith("data:image/")) {
    return undefined;
  }

  if (trimmed.startsWith("https://")) {
    // Bloquer les domaines médias tiers
    if (isImageDomainBlocked(trimmed)) {
      return undefined;
    }
    return trimmed;
  }

  if (trimmed.startsWith("/")) {
    return trimmed;
  }

  return undefined;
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
    return "Illustration générée par intelligence artificielle — Bobo News";
  }

  return undefined;
}

/**
 * Vrai visuel d'article (photo ou illustration IA signalée). Sert à choisir l'article
 * mis en avant, jamais à masquer un article : sans image, il reste dans les listes.
 */
export function hasRealArticleImage(article: Pick<Article, "imageUrl" | "imageKind" | "imageSource">) {
  if (!normalizeArticleImageUrl(article.imageUrl)) return false;
  if (article.imageSource === "local-fallback") return false;
  return normalizeArticleImageKind(article.imageKind, true) !== "fallback";
}
