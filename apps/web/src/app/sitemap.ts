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
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/actualites`,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/search`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/a-propos`,
      lastModified: new Date(),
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
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/publicite`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/mentions-legales`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/confidentialite`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];

  const categoryPages: MetadataRoute.Sitemap = OFFICIAL_CATEGORIES.map((category) => ({
    url: `${SITE_URL}/${category.slug}`,
    lastModified: new Date(),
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
        lastModified: isValidDate(article.updatedAt) ? new Date(article.updatedAt!) : isValidDate(article.publishedAt) ? new Date(article.publishedAt!) : new Date(),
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
