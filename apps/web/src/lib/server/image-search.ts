import { buildImageQuery } from "./image-search-query";
import { searchBestImage } from "./image-search-service";
import type { ImageSearchResult as PipelineResult } from "./image-search.types";

export type ImageSearchResult = {
  url: string;
  thumbnailUrl?: string;
  alt: string;
  credit?: string;
  source: "serper";
  width?: number;
  height?: number;
  query: string;
  httpStatus: number;
  candidates: string[];
  pipeline?: PipelineResult;
};

export function buildSerperQuery(title: string): string {
  return buildImageQuery(title);
}

export async function searchArticleImage(title: string): Promise<ImageSearchResult | null> {
  // La présence de la clé active Serper par défaut. Le flag ne sert qu'à
  // désactiver explicitement le provider (`false`) pour une maintenance.
  if (process.env.IMAGE_SEARCH_ENABLED === "false" || !process.env.SERPER_API_KEY) return null;
  const query = buildSerperQuery(title);
  if (!query) return null;

  try {
    let result = await searchBestImage(query);
    if (!result.selected) {
      const genericQuery = query.split(/\s+/).slice(0, 4).join(" ");
      if (genericQuery && genericQuery !== query) result = await searchBestImage(genericQuery);
    }
    const selected = result.selected;
    if (!selected) return null;
    return {
      url: selected.imageUrl,
      thumbnailUrl: selected.thumbnailUrl,
      alt: title,
      credit: selected.credit ?? `Source : ${selected.sourceName}`,
      source: "serper",
      width: selected.width,
      height: selected.height,
      query,
      httpStatus: result.httpStatus,
      candidates: result.candidates.flatMap((candidate) => [candidate.imageUrl, candidate.thumbnailUrl]),
      pipeline: result,
    };
  } catch (error) {
    const status = (error as { status?: number }).status ?? 0;
    console.error(JSON.stringify({ event: "image_search_failed", query, status }));
    return null;
  }
}

export function isImageSearchConfigured(): boolean {
  return process.env.IMAGE_SEARCH_ENABLED !== "false" && Boolean(process.env.SERPER_API_KEY);
}
