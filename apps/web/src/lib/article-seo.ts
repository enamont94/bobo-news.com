import type { Metadata } from "next";
import { getCategoryLabel } from "@/config/categories";
import { getArticleImage, type ResolvedArticleImage } from "@/lib/article-image";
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

export function getArticleSocialImage(article: Article): ResolvedArticleImage {
  // This deliberately uses the same resolver as the visible article cover.
  // Social previews must never point at a different, low-quality thumbnail.
  return getArticleImage({
    id: article.id,
    slug: article.slug,
    title: article.title,
    category: article.category,
    tags: article.tags,
    imageUrl: article.imageUrl,
    imageAlt: article.imageAlt,
    imageCredit: article.imageCredit,
    imageSource: article.imageSource,
    imageKind: article.imageKind,
  });
}

export function buildArticleMetadata(article: Article): Metadata {
  const image = getArticleSocialImage(article);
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
      images: [{ url: image.src, alt: image.alt, width: 1200, height: 675 }],
      tags: article.tags?.filter(Boolean),
    },
    twitter: {
      card: "summary_large_image",
      title: article.seoTitle?.trim() || article.title,
      description,
      images: [image.src],
    },
  };
}

export function buildArticleJsonLd(article: Article) {
  const image = getArticleSocialImage(article);
  const publishedAt = isValidDate(article.publishedAt) ? article.publishedAt : undefined;
  const modifiedAt = isValidDate(article.updatedAt) ? article.updatedAt : publishedAt;

  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: getArticleSeoDescription(article),
    image: [{
      "@type": "ImageObject",
      url: image.src,
      width: 1200,
      height: 675,
      caption: image.alt,
    }],
    ...(publishedAt ? { datePublished: publishedAt } : {}),
    ...(modifiedAt ? { dateModified: modifiedAt } : {}),
    author: { "@type": "Organization", name: PUBLISHER_NAME, url: SITE_URL },
    publisher: { "@type": "Organization", name: PUBLISHER_NAME, url: SITE_URL },
    mainEntityOfPage: { "@type": "WebPage", "@id": getArticleCanonical(article) },
    url: getArticleCanonical(article),
    articleSection: getCategoryLabel(article.category),
    ...(article.tags?.length ? { keywords: article.tags.join(", ") } : {}),
    inLanguage: "fr-FR",
    isAccessibleForFree: true,
  };
}

export function isValidDate(value?: string) {
  return Boolean(value && Number.isFinite(new Date(value).getTime()));
}
