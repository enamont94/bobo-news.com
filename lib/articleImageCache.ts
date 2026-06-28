import { generateImageFromPrompt, generateImagePrompt } from "@/lib/ai/image-generation";
import type { ImageStyle } from "@/lib/ai/image-generation";
import { buildImageQuery, getCategoryDefinition } from "@/lib/editorial-taxonomy";
import type { NewsCategory } from "@/types/article";

/* Server-side in-memory image cache (slug → generated image URL) */
const imageCache = new Map<string, string>();

/* Known Unsplash fallback URLs — these are the ones we want to replace */
const FALLBACK_UNSPLASH_DOMAINS = ["images.unsplash.com"];

function isFallbackImage(url: string): boolean {
  if (!url) return true;
  try {
    const { hostname } = new URL(url);
    return FALLBACK_UNSPLASH_DOMAINS.some((d) => hostname.includes(d));
  } catch {
    return false;
  }
}

/* Map each category to the most fitting image style */
const CATEGORY_STYLE: Record<NewsCategory, ImageStyle> = {
  France:        "photo-realiste",
  International: "geopolitique",
  Business:      "finance",
  Tech:          "tech-futuriste",
  Crypto:        "finance",
  Sport:         "sport",
  Politique:     "media-premium",
  Science:       "photo-realiste",
  Santé:         "photo-realiste",
  Immobilier:    "photo-realiste",
  Culture:       "culture",
};

/**
 * Returns the best image URL for an article.
 * - If the article has a real publisher image → return it.
 * - If it has a fallback Unsplash image → try to generate via OpenRouter, cache it.
 * - If generation fails → keep the fallback (never throws).
 */
export async function getOrGenerateArticleImage(
  slug: string,
  title: string,
  category: NewsCategory,
  currentImage: string
): Promise<string> {
  /* Already cached from a previous visit */
  if (imageCache.has(slug)) {
    return imageCache.get(slug)!;
  }

  /* Real publisher image — no need to generate */
  if (!isFallbackImage(currentImage)) {
    return currentImage;
  }

  /* Build prompt */
  const style = CATEGORY_STYLE[category] ?? "media-premium";
  const prompt = generateImagePrompt(title, { style, category });

  /* Call OpenRouter with a 30s timeout */
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);

    const result = await generateImageFromPrompt(prompt, { style, ratio: "16:9", category });
    clearTimeout(timeout);

    if (result.success) {
      imageCache.set(slug, result.image.url);
      return result.image.url;
    }
  } catch {
    /* Generation failed — silent fallback */
  }

  const def = getCategoryDefinition(category);
  return currentImage || `https://source.unsplash.com/1200x675/?${buildImageQuery(category, title)}&${def.slug}`;
}

/* Expose cache for cache-warming (optional) */
export function getCachedImage(slug: string): string | undefined {
  return imageCache.get(slug);
}

export function setCachedImage(slug: string, url: string): void {
  imageCache.set(slug, url);
}
