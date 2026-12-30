import type { AdSlotName } from "@/lib/types";

/** Partenaires publicitaires actifs (création maison, sans régie). */
export const PARTNERS = {
  "bobo-prod": {
    name: "Bobo Prod",
    url: "https://bobo-prod.com/",
    utm: { utm_source: "bobo-news", utm_medium: "display", utm_campaign: "partenaire-2026" },
  },
  "je-partage-mon-repas": {
    name: "Je partage mon repas",
    url: "https://jepartagemonrepas.com/",
    utm: { utm_source: "bobo-news", utm_medium: "display", utm_campaign: "partenaire-2026" },
  },
} as const;

export type PartnerId = keyof typeof PARTNERS;

/**
 * Partenaire affiché dans chaque emplacement non vendu. Les deux marques
 * alternent en descendant la page ; le pied de page est toujours Bobo Prod.
 */
export const SLOT_PARTNERS: Record<AdSlotName, PartnerId> = {
  homepage_top: "je-partage-mon-repas",
  homepage_after_hero: "bobo-prod",
  homepage_middle: "je-partage-mon-repas",
  homepage_in_feed: "bobo-prod",
  homepage_bottom: "je-partage-mon-repas",
  homepage_sidebar: "bobo-prod",
  homepage_sidebar_2: "je-partage-mon-repas",
  category_top: "je-partage-mon-repas",
  category_in_feed: "bobo-prod",
  category_sidebar: "bobo-prod",
  category_sidebar_2: "je-partage-mon-repas",
  article_top: "je-partage-mon-repas",
  article_middle: "bobo-prod",
  article_middle_2: "je-partage-mon-repas",
  article_before_related: "bobo-prod",
  article_bottom: "je-partage-mon-repas",
  actualites_top: "je-partage-mon-repas",
  actualites_in_feed: "bobo-prod",
};

export function partnerTargetUrl(partner: PartnerId, placement: string) {
  const config = PARTNERS[partner];
  const url = new URL(config.url);
  for (const [key, value] of Object.entries(config.utm)) url.searchParams.set(key, value);
  url.searchParams.set("utm_content", placement);
  return url.toString();
}

/** Lien de redirection suivi : enregistre le clic puis redirige vers le partenaire. */
export function partnerClickHref(partner: PartnerId, placement: string, pagePath?: string, articleSlug?: string) {
  const params = new URLSearchParams({ partner, placement });
  if (pagePath) params.set("pagePath", pagePath);
  if (articleSlug) params.set("articleSlug", articleSlug);
  return `/api/ads/partner?${params.toString()}`;
}
