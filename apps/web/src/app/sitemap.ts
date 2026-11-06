import type { MetadataRoute } from "next";
import { OFFICIAL_CATEGORIES } from "@/config/categories";
import { getPublishedArticles } from "@/services/articles.service";
import { isValidDate } from "@/lib/article-seo";
import { getPublishedPodcastEpisodes } from "@/services/podcast-episodes.service";

const SITE_URL = "https://bobo-news.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/actualites`,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/search`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/a-propos`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/reportages`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/podcasts`,
      changeFrequency: "daily",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/publicite`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/contact`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/about`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/privacy`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/mentions-legales`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/confidentialite`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];

  const categoryPages: MetadataRoute.Sitemap = OFFICIAL_CATEGORIES.map((category) => ({
    url: `${SITE_URL}/${category.slug}`,
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));

  let articlePages: MetadataRoute.Sitemap = [];
  try {
    const articles = await getPublishedArticles();
    articlePages = articles
      .filter((article) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug) && article.title.trim() && article.content.trim())
      .map((article) => ({
        url: `${SITE_URL}/articles/${article.slug}`,
        lastModified: isValidDate(article.updatedAt) ? new Date(article.updatedAt!) : isValidDate(article.publishedAt) ? new Date(article.publishedAt!) : undefined,
        changeFrequency: "weekly" as const,
        priority: 0.7,
        // Sitemap image : permet à Google Images d'indexer les photos d'archives des articles.
        ...(article.imageUrl ? { images: [article.imageUrl.startsWith("/") ? `${SITE_URL}${article.imageUrl}` : article.imageUrl] } : {}),
      }));
  } catch {
    // If articles fetch fails, return static pages only
  }

  const podcastPages: MetadataRoute.Sitemap = (await getPublishedPodcastEpisodes()).map((episode) => ({
    url: `${SITE_URL}/podcasts/${episode.slug}`,
    lastModified: isValidDate(episode.updatedAt) ? new Date(episode.updatedAt) : new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.5,
    ...(episode.coverUrl ? { images: [episode.coverUrl] } : {}),
  }));

  return [...staticPages, ...categoryPages, ...articlePages, ...podcastPages];
}
