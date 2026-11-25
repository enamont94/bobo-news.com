import type { ImageCandidate } from "./media-types";

/**
 * Photos trouvées sur internet (recherche Google Images et équivalents) :
 * retenues en priorité par choix éditorial, créditées « Photo DR / site »,
 * jamais reprises d'un média concurrent, d'une banque d'images filigranée ni
 * d'un réseau social (filtrage isUsablePhoto + relecture visuelle).
 */
export const INTERNET_PHOTO_PROVIDERS = ["google-cse", "google-playwright", "apify", "bright-data"] as const;
export function isInternetPhoto(candidate: Pick<ImageCandidate, "provider" | "sourcePageUrl">): boolean {
  return (INTERNET_PHOTO_PROVIDERS as readonly string[]).includes(candidate.provider) && /^https:\/\//.test(candidate.sourcePageUrl ?? "");
}

/** Search engines and official domains never establish permission to reuse. */
export function hasReusableLicense(candidate: Pick<ImageCandidate, "provider" | "license" | "licenseUrl" | "creator" | "sourcePageUrl">): boolean {
  if (!candidate.sourcePageUrl?.startsWith("https://")) return false;
  // Pexels : licence maison autorisant l'usage commercial et la modification.
  if (candidate.provider === "pexels") {
    try {
      return new URL(candidate.sourcePageUrl).hostname.endsWith("pexels.com") && candidate.license === "pexels"
        && candidate.licenseUrl === "https://www.pexels.com/license/" && Boolean(candidate.creator?.trim());
    } catch { return false; }
  }
  // Article source : seulement si la page déclare une licence Creative Commons.
  if (!["openverse", "wikimedia-commons", "article-source"].includes(candidate.provider)) return false;
  const license = (candidate.license ?? "").trim().toLowerCase().replace(/[_\s]+/g, "-");
  // Noncommercial and no-derivatives licences are incompatible with ads/crops.
  if (/\b(nc|nd)\b/.test(license)) return false;
  const publicDomain = /^(cc0|cc-zero|public-domain|pdm)(?:-1\.0)?$/.test(license);
  const attribution = /^(?:cc-)?by(?:-sa)?(?:-[1-4]\.0)?(?:-igo)?$/.test(license);
  if (!publicDomain && !attribution) return false;
  if (attribution && !candidate.creator?.trim()) return false;
  try {
    const url = new URL(candidate.licenseUrl ?? "");
    return url.protocol === "https:" && ["creativecommons.org", "www.creativecommons.org"].includes(url.hostname)
      && (publicDomain ? /^\/publicdomain\/(zero|mark)\/1\.0\//.test(url.pathname)
        : /^\/licenses\/by(?:-sa)?\/[1-4]\.0\//.test(url.pathname));
  } catch { return false; }
}
