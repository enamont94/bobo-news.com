import { buildImageQuery } from "./image-search-query";
import type { ImageSearchResult as PipelineResult } from "./image-search.types";

export type ImageSearchResult = {
  url: string;
  thumbnailUrl?: string;
  alt: string;
  credit?: string;
  source: "google-playwright";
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

/**
 * Intentionally disabled in the Next.js process.
 *
 * Serper is called only by the Worker publication image pipeline. Keeping
 * this function as a null-returning compatibility boundary prevents page
 * rendering, admin previews and SSR from consuming Serper credits.
 */
export async function searchArticleImage(title: string): Promise<ImageSearchResult | null> {
  void title;
  return null;
}

export function isImageSearchConfigured(): boolean {
  return false;
}
