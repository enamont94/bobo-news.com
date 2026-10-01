import type { ImageCandidate } from "./media-types";
import { isFromBlockedDomain, isLikelyNonEditorialImage } from "./image-search";

const FREE_LICENSE = /^(?:cc0|pdm|public domain|cc[ -]by(?:[ -]sa)?(?:[ -]\d(?:\.\d)?)?)$/i;
const STOP = new Set("avec après avant cette dans depuis entre leurs notre votre selon pour sous mais plus moins lors suite france ivoire côte cote actualité photo image arrestation enquête affaire annonce nouveau nouvelle commandant président gouvernement".split(" "));

// Confirmed by visual inspection of the published Kafolo article: this asset is
// a large SCI logo, not a photograph of the event. Match the content-addressed
// filename so the same asset is rejected even if it appears under another path.
const KNOWN_MISLEADING_ASSET_FILENAMES = new Set(["cover-c3d3c5941cef07ef.webp"]);

export function isKnownMisleadingImageUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const path = new URL(url, "https://bobo-news.com").pathname.toLowerCase();
    return KNOWN_MISLEADING_ASSET_FILENAMES.has(path.split("/").at(-1) ?? "");
  } catch {
    return false;
  }
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function terms(value: string): string[] {
  return [...new Set(normalize(value).split(/\s+/).filter((term) => term.length > 3 && !STOP.has(term)))];
}

/** Search rankings are not evidence of a reusable or event-specific photograph. */
export function assessAutomaticImage(candidate: ImageCandidate, articleTitle: string): { allowed: boolean; reason: string } {
  if (isKnownMisleadingImageUrl(candidate.imageUrl) || isKnownMisleadingImageUrl(candidate.thumbnailUrl)) return { allowed: false, reason: "KNOWN_MISLEADING_ASSET" };
  if (!candidate.license || !FREE_LICENSE.test(candidate.license.trim())) return { allowed: false, reason: "RIGHTS_UNVERIFIED" };
  if (!candidate.sourcePageUrl || candidate.sourcePageUrl === candidate.imageUrl) return { allowed: false, reason: "SOURCE_PAGE_MISSING" };
  if (!candidate.credit?.trim()) return { allowed: false, reason: "CREDIT_MISSING" };
  if (isFromBlockedDomain(candidate.imageUrl) || isLikelyNonEditorialImage(candidate)) return { allowed: false, reason: "NON_EDITORIAL_IMAGE" };
  if (candidate.width < 800 || candidate.height < 450) return { allowed: false, reason: "LOW_RESOLUTION" };
  const imageText = normalize(`${candidate.title} ${candidate.description ?? ""}`);
  const titleTerms = terms(articleTitle);
  const matches = titleTerms.filter((term) => imageText.split(" ").includes(term));
  // A broad country, category or copied search query is never enough to identify an event.
  if (titleTerms.length < 2 || matches.length < Math.min(2, titleTerms.length)) return { allowed: false, reason: "SUBJECT_UNVERIFIED" };
  return { allowed: true, reason: "LICENSED_SUBJECT_MATCH" };
}

export function plainMetadata(value?: string): string | undefined {
  if (!value) return undefined;
  return value.replace(/<[^>]*>/g, " ").replace(/&(?:amp|lt|gt|quot|#39);/g, " ").replace(/\s+/g, " ").trim() || undefined;
}
