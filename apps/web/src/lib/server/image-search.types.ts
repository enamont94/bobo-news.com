export type RightsStatus = "pending_review" | "authorized" | "restricted" | "rejected";
export type ValidationStatus = "pending" | "validated" | "failed";

export interface ImageCandidate {
  query: string;
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  sourcePageUrl: string;
  sourceDomain: string;
  sourceName: string;
  width: number;
  height: number;
  provider: "google-playwright";
  providerPosition: number;
  relevanceScore: number;
  technicalScore: number;
  sourceTrustScore: number;
  validationStatus: ValidationStatus;
  rightsStatus: RightsStatus;
  copyrightNotice?: string;
  creator?: string;
  credit?: string;
  retrievedAt: Date;
}

export interface ImageSearchResult {
  selected: ImageCandidate | null;
  candidates: ImageCandidate[];
  query: string;
  cacheHit: boolean;
  httpStatus: number;
  durationMs: number;
}

export interface ImageSearchCache {
  get(key: string): Promise<ImageSearchResult | null>;
  set(key: string, value: ImageSearchResult, ttlMs: number): Promise<void>;
}
