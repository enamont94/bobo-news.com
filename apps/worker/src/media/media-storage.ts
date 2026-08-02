import type { R2Bucket } from "@cloudflare/workers-types";
import type { DownloadedImage, StoredMedia } from "./media-types";

export interface MediaStorage {
  upload(key: string, image: DownloadedImage, metadata: Record<string, string>): Promise<void>;
  delete(key: string): Promise<void>;
  getPublicUrl(key: string): string;
  getSignedUrl(key: string, expiresInSeconds: number): Promise<string | null>;
  exists(key: string): Promise<boolean>;
}

export class R2MediaStorage implements MediaStorage {
  constructor(private readonly bucket: R2Bucket, private readonly publicBaseUrl: string) {}
  async upload(key: string, image: DownloadedImage, metadata: Record<string, string>) {
    await this.bucket.put(key, image.bytes, { httpMetadata: { contentType: image.mimeType, cacheControl: "public, max-age=31536000, immutable" }, customMetadata: metadata });
  }
  async delete(key: string) { await this.bucket.delete(key); }
  getPublicUrl(key: string) { return `${this.publicBaseUrl.replace(/\/$/, "")}/${key}`; }
  async getSignedUrl() { return null; }
  async exists(key: string) { return Boolean(await this.bucket.head(key)); }
}

export function createMediaStorage(bucket: R2Bucket | undefined, publicBaseUrl?: string): MediaStorage | null {
  if (!bucket || !publicBaseUrl) return null;
  return new R2MediaStorage(bucket, publicBaseUrl);
}
