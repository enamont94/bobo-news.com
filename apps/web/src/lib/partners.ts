/** Partenaires publicitaires actifs (création maison, sans régie). */
export const PARTNERS = {
  "bobo-prod": {
    name: "Bobo Prod",
    url: "https://bobo-prod.com/",
    utm: { utm_source: "bobo-news", utm_medium: "display", utm_campaign: "partenaire-2026" },
  },
} as const;

export type PartnerId = keyof typeof PARTNERS;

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
