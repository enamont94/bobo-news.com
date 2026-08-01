import type { ImageCandidate } from "./image-search.types";

export interface ImageProvider {
  readonly name: string;
  search(query: string, limit: number): Promise<{ status: number; candidates: ImageCandidate[] }>;
}
