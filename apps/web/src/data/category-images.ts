import { getFallbacksForCategory, imageFallbacks, type ArticleFallbackImage } from "@/data/image-fallbacks";
import type { CategorySlug } from "@/lib/types";

export type CategoryImage = ArticleFallbackImage;

export const categoryImages = Object.fromEntries(
  (Object.keys(imageFallbacks) as CategorySlug[]).map((category) => [category, getFallbacksForCategory(category)[0]]),
) as Record<CategorySlug, CategoryImage>;

export function getCategoryIllustration(category?: string, seed?: string): CategoryImage {
  const slug = isCategorySlug(category) ? category : "france";
  const fallbacks = getFallbacksForCategory(slug);
  const index = seed ? stableHash(seed) % fallbacks.length : 0;
  return fallbacks[index] ?? fallbacks[0];
}

function isCategorySlug(value?: string): value is CategorySlug {
  return Boolean(value && value in imageFallbacks);
}

function stableHash(value: string) {
  let hash = 0;

  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }

  return Math.abs(hash);
}
