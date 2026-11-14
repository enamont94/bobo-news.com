export type MediaStatus = "active" | "archived" | "blocked" | "failed";
export type RightsStatus = "pending_review" | "authorized" | "restricted" | "rejected";
export type ValidationStatus = "pending" | "validated" | "failed";

export interface ImageCandidate {
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  sourcePageUrl: string;
  sourceDomain: string;
  sourceName: string;
  width: number;
  height: number;
  provider: "article-source" | "pexels" | "google-playwright" | "google-cse" | "openverse" | "wikimedia-commons" | "bright-data" | "apify";
  providerPosition: number;
  license?: string;
  licenseUrl?: string;
  copyrightNotice?: string;
  creator?: string;
  credit?: string;
}

export interface DownloadedImage {
  bytes: ArrayBuffer;
  mimeType: string;
  extension: "jpg" | "png" | "webp" | "gif" | "avif";
  width: number;
  height: number;
  sha256: string;
  sizeBytes: number;
}

export interface StoredMedia {
  id: string;
  publicUrl: string;
  sha256: string;
  width: number;
  height: number;
  mimeType: string;
}
