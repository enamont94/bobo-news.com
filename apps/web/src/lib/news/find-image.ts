import type { NewsCategorySlug } from "./types";

const FALLBACK_BY_CATEGORY: Record<NewsCategorySlug, string> = {
  "a-la-une": "/media/photos/generic/newsroom.webp",
  france: "/media/photos/france/paris-skyline.webp",
  international: "/media/photos/international/world-flags.webp",
  politique: "/media/photos/politics/parliament-hemicycle.webp",
  tech: "/media/photos/tech/data-center.webp",
  sport: "/media/photos/sport/stadium.webp",
  culture: "/media/photos/culture/cinema-hall.webp",
};

const DEFAULT_FALLBACK = "/media/photos/generic/newsroom.webp";

export function findFallbackImage(category: NewsCategorySlug): string {
  return FALLBACK_BY_CATEGORY[category] ?? DEFAULT_FALLBACK;
}