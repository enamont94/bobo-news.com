import type { NewsCategorySlug } from "./types";

const FALLBACK_BY_CATEGORY: Record<NewsCategorySlug, string> = {
  "a-la-une": "/media/placeholders/france.svg",
  france: "/media/placeholders/france.svg",
  international: "/media/placeholders/international.svg",
  politique: "/media/placeholders/politique.svg",
  economie: "/media/placeholders/france.svg",
  tech: "/media/placeholders/tech.svg",
  sport: "/media/placeholders/sport.svg",
  culture: "/media/placeholders/culture.svg",
  sante: "/media/placeholders/science.svg",
};

const DEFAULT_FALLBACK = "/media/placeholders/france.svg";

export function findFallbackImage(category: NewsCategorySlug): string {
  return FALLBACK_BY_CATEGORY[category] ?? DEFAULT_FALLBACK;
}
