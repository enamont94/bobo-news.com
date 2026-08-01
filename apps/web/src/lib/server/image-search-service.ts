import { fetchSerperImages, mapSerperImage } from "./serper-client";
import { imageSearchCache, imageSearchCacheKey } from "./image-search-cache";
import { assertSafeImageUrl, validateRemoteImage } from "./image-search-validation";
import type { ImageCandidate, ImageSearchResult } from "./image-search.types";

const BLACKLIST = ["facebook.com", "instagram.com", "tiktok.com", "twitter.com", "x.com", "youtube.com", "shutterstock.com", "gettyimages.com", "istockphoto.com"];
const BLOCKED_TERMS = /logo|favicon|icon|pixel|tracking|placeholder|avatar|watermark|sprite|thumbnail/i;

function canonicalUrl(raw: string): string {
  const url = new URL(raw);
  url.hash = "";
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "fbclid", "gclid"]) url.searchParams.delete(key);
  return url.toString().replace(/\/$/, "");
}

function score(candidate: ImageCandidate): ImageCandidate {
  const terms = candidate.query.toLowerCase().split(/\s+/).filter((term) => term.length > 2);
  const haystack = `${candidate.title} ${candidate.sourceName} ${candidate.sourceDomain}`.toLowerCase();
  const relevance = terms.length ? terms.filter((term) => haystack.includes(term)).length / terms.length : 0;
  const resolution = Math.min(1, (candidate.width * candidate.height) / (1600 * 900));
  const orientation = candidate.width >= candidate.height && candidate.width / Math.max(candidate.height, 1) >= 1.3 ? 1 : 0.35;
  const position = Math.max(0, 1 - (Math.max(candidate.providerPosition, 1) - 1) / 10);
  const trusted = /\.gouv\.fr$|\.gov$|un\.org$|wikimedia\.org$|unsplash\.com$|pexels\.com$|pixabay\.com$/i.test(candidate.sourceDomain) ? 1 : 0.55;
  return { ...candidate, relevanceScore: Math.round(relevance * 100), technicalScore: Math.round((resolution * 0.65 + orientation * 0.25 + position * 0.1) * 100), sourceTrustScore: Math.round(trusted * 100) };
}

export async function searchBestImage(query: string): Promise<ImageSearchResult> {
  const startedAt = Date.now();
  const key = await imageSearchCacheKey(query);
  const cached = await imageSearchCache.get(key);
  if (cached) return { ...cached, cacheHit: true };

  const response = await fetchSerperImages(query, 10);
  const seenUrls = new Set<string>();
  const seenHashes = new Set<string>();
  const candidates: ImageCandidate[] = [];

  for (const raw of response.images) {
    const candidate = mapSerperImage(raw, query);
    if (!candidate || candidate.width < 400 || candidate.height < 250) continue;
    let url: string;
    try { url = canonicalUrl(assertSafeImageUrl(candidate.imageUrl).toString()); } catch { continue; }
    if (BLACKLIST.some((domain) => candidate.sourceDomain === domain || candidate.sourceDomain.endsWith(`.${domain}`))) continue;
    if (BLOCKED_TERMS.test(`${candidate.imageUrl} ${candidate.title}`) || seenUrls.has(url)) continue;
    seenUrls.add(url);
    try {
      const validation = await validateRemoteImage(candidate.imageUrl);
      if (seenHashes.has(validation.sha256)) continue;
      seenHashes.add(validation.sha256);
      candidates.push(score({ ...candidate, validationStatus: "validated" }));
    } catch {
      // An inaccessible result is discarded; another candidate may still be valid.
    }
  }

  candidates.sort((a, b) => (b.relevanceScore + b.technicalScore + b.sourceTrustScore) - (a.relevanceScore + a.technicalScore + a.sourceTrustScore));
  const result: ImageSearchResult = { selected: candidates[0] ?? null, candidates: candidates.slice(0, 10), query, cacheHit: false, httpStatus: response.status, durationMs: Date.now() - startedAt };
  await imageSearchCache.set(key, result, 24 * 60 * 60 * 1000);
  console.info(JSON.stringify({ event: "image_search_completed", query, durationMs: result.durationMs, imageCount: candidates.length, cacheHit: false }));
  return result;
}
