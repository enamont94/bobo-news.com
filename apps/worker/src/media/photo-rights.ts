import type { ImageCandidate } from "./media-types";

/** Search engines and official domains never establish permission to reuse. */
const US_FEDERAL = /\b(?:NASA|NOAA|USGS|(?:The )?White House|U\.?S\.? (?:Army|Navy|Air Force|Marine Corps|Coast Guard|Space Force|Department of [A-Z]\w+|Geological Survey|Embassy)|United States Department of [A-Z]\w+|Centers for Disease Control)\b/;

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
  const attribution = /^(?:cc-)?by(?:-sa)?(?:-(?:[1-4]\.0|2\.5))?(?:-igo)?$/.test(license);
  if (!publicDomain && !attribution) return false;
  if (attribution && !candidate.creator?.trim()) return false;
  // Domaine public déclaré par Commons sans adresse Creative Commons : la mention seule ne suffit pas.
  // Exception : organismes fédéraux américains, dont les photos officielles ne sont pas protégées aux États-Unis.
  if (candidate.provider === "wikimedia-commons" && license === "public-domain" && !candidate.licenseUrl?.trim()) {
    try { return new URL(candidate.sourcePageUrl).hostname === "commons.wikimedia.org" && US_FEDERAL.test(candidate.creator ?? ""); } catch { return false; }
  }
  try {
    // Commons publie souvent l'adresse sans barre finale ni https.
    const url = new URL((candidate.licenseUrl ?? "").replace(/^http:/i, "https:").replace(/^\/\//, "https://").replace(/([0-9])$/, "$1/"));
    return url.protocol === "https:" && ["creativecommons.org", "www.creativecommons.org"].includes(url.hostname)
      && (publicDomain ? /^\/publicdomain\/(zero|mark)\/1\.0\//.test(url.pathname)
        : /^\/licenses\/by(?:-sa)?\/(?:[1-4]\.0|2\.5)\//.test(url.pathname));
  } catch { return false; }
}
