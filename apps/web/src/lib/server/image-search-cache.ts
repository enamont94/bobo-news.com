import type { ImageSearchCache, ImageSearchResult } from "./image-search.types";

type Entry = { expiresAt: number; value: ImageSearchResult };

export class MemoryImageSearchCache implements ImageSearchCache {
  private readonly entries = new Map<string, Entry>();

  async get(key: string): Promise<ImageSearchResult | null> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: ImageSearchResult, ttlMs: number): Promise<void> {
    this.entries.set(key, { value, expiresAt: Date.now() + ttlMs });
  }
}

export async function imageSearchCacheKey(query: string): Promise<string> {
  const bytes = new TextEncoder().encode(query.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const imageSearchCache = new MemoryImageSearchCache();
