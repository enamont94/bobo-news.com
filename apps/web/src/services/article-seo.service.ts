import "server-only";

import { getApiBaseUrl } from "@/services/podcast-episodes.service";

export type ArticleSeoOverride = { seoTitle: string | null; seoDescription: string | null; seoImageUrl: string | null };

export const articleSeoTag = (slug: string) => `article-seo:${slug}`;

/** Titre, description et image de partage saisis dans l'administration pour un article. */
export async function getArticleSeoOverride(slug: string): Promise<ArticleSeoOverride | undefined> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/article-seo/${encodeURIComponent(slug)}`, {
      next: { revalidate: 3600, tags: [articleSeoTag(slug)] },
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return undefined;
    return ((await response.json()) as { seo?: ArticleSeoOverride }).seo;
  } catch {
    return undefined;
  }
}
