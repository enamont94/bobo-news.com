import type { Metadata } from "next";
import { getCategoryLabel } from "@/config/categories";
import type { Article } from "@/lib/types";

export const SITE_URL = "https://bobo-news.com";
const PUBLISHER_NAME = "Bobo News";

export function getArticleCanonical(article: Pick<Article, "slug">) {
  return `${SITE_URL}/articles/${encodeURIComponent(article.slug)}`;
}

export function getArticleSeoDescription(article: Pick<Article, "excerpt" | "seoDescription">) {
  const value = (article.seoDescription ?? article.excerpt ?? "").replace(/\s+/g, " ").trim();
  return value.length > 160 ? `${value.slice(0, 157).trimEnd()}…` : value;
}

export function buildArticleMetadata(article: Article): Metadata {
  const canonical = getArticleCanonical(article);
  const description = getArticleSeoDescription(article);
  const category = getCategoryLabel(article.category);
  const keywords = [...(article.tags ?? []), category].filter(Boolean);
  const publishedAt = isValidDate(article.publishedAt) ? article.publishedAt : undefined;
  const modifiedAt = isValidDate(article.updatedAt) ? article.updatedAt : publishedAt;

  return {
    title: article.seoTitle?.trim() || article.title,
    description,
    alternates: { canonical },
    keywords,
    openGraph: {
      title: article.seoTitle?.trim() || article.title,
      description,
      url: canonical,
      type: "article",
      locale: "fr_FR",
      siteName: PUBLISHER_NAME,
      ...(publishedAt ? { publishedTime: publishedAt } : {}),
      ...(modifiedAt ? { modifiedTime: modifiedAt } : {}),
      tags: article.tags?.filter(Boolean),
      ...(article.imageUrl ? { images: [{ url: article.imageUrl, alt: article.imageAlt || article.title }] } : {}),
    },
    twitter: {
      card: article.imageUrl ? "summary_large_image" : "summary",
      title: article.seoTitle?.trim() || article.title,
      description,
    },
  };
}

export function buildArticleJsonLd(article: Article) {
  const publishedAt = isValidDate(article.publishedAt) ? article.publishedAt : undefined;
  const modifiedAt = isValidDate(article.updatedAt) ? article.updatedAt : publishedAt;

  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: getArticleSeoDescription(article),
    ...(publishedAt ? { datePublished: publishedAt } : {}),
    ...(modifiedAt ? { dateModified: modifiedAt } : {}),
    author: { "@type": "Organization", name: PUBLISHER_NAME, url: SITE_URL },
    publisher: { "@type": "Organization", name: PUBLISHER_NAME, url: SITE_URL },
    mainEntityOfPage: { "@type": "WebPage", "@id": getArticleCanonical(article) },
    url: getArticleCanonical(article),
    articleSection: getCategoryLabel(article.category),
    ...(article.imageUrl ? { image: [buildImageObject(article)] } : {}),
    ...(article.tags?.length ? { keywords: article.tags.join(", ") } : {}),
    inLanguage: "fr-FR",
    isAccessibleForFree: true,
  };
}

// Données structurées de l'image pour Google Images : légende, crédit et,
// pour les archives Wikimedia Commons, la page de licence.
function buildImageObject(article: Article) {
  const credit = article.imageCredit?.trim();
  const isArchive = /wikimedia/i.test(`${credit ?? ""} ${article.imageSource ?? ""}`);
  return {
    "@type": "ImageObject",
    url: absoluteUrl(article.imageUrl ?? ""),
    contentUrl: absoluteUrl(article.imageUrl ?? ""),
    caption: article.imageAlt || article.title,
    ...(credit ? { creditText: credit } : {}),
    ...(isArchive ? { acquireLicensePage: "https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia" } : {}),
  };
}

function absoluteUrl(value: string) {
  return value.startsWith("/") ? `${SITE_URL}${value}` : value;
}

export function isValidDate(value?: string) {
  return Boolean(value && Number.isFinite(new Date(value).getTime()));
}
