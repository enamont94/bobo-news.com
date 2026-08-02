import type { ImageCandidate, ImageSearchResult } from "./image-search.types";

export async function searchBestImage(query: string): Promise<ImageSearchResult> {
  // Kept as a compatibility boundary for old admin imports. The Next.js
  // process must never call Serper; image resolution belongs to the Worker.
  return { selected: null, candidates: [] as ImageCandidate[], query, cacheHit: false, httpStatus: 0, durationMs: 0 };
}
