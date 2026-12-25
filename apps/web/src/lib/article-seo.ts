import { generatedVariant, isGeneratedImageUrl } from "@/lib/generated-image";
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

  // Le titre SEO peut déjà finir par « - Bobo News » : on ne répète pas la marque.
  const headline = (article.seoTitle?.trim() || article.title).replace(/\s*[-–—|]\s*Bobo News\s*$/i, "");
  const shareTitle = `${headline} – ${PUBLISHER_NAME}`;
  // Image de partage choisie dans l'administration, sinon la carte 1200×630
  // (photo de l'article, titre et signature Bobo News), puis la photo seule.
  // Illustration générée : sa version 1200×630 porte déjà la signature et la mention IA (que le bandeau de titre masquerait).
  const card = { url: isGeneratedImageUrl(article.imageUrl) ? generatedVariant(article.imageUrl, "og.jpg") : `/partage/article/${encodeURIComponent(article.slug)}`, width: 1200, height: 630, alt: shareTitle, type: "image/jpeg" };
  // Les photos sont stockées en 1200×675 (16:9) : dimensions déclarées pour un aperçu immédiat.
  const photo = article.imageUrl ? [{ url: article.imageUrl, width: 1200, height: 675, alt: article.imageAlt || article.title }] : [];
  const images = article.seoImageUrl ? [{ url: article.seoImageUrl, alt: shareTitle }, card] : [card, ...photo];

  return {
    title: { absolute: shareTitle },
    description,
    alternates: { canonical },
    keywords,
    openGraph: {
      title: shareTitle,
      description,
      url: canonical,
      type: "article",
      locale: "fr_FR",
      siteName: PUBLISHER_NAME,
      ...(publishedAt ? { publishedTime: publishedAt } : {}),
      ...(modifiedAt ? { modifiedTime: modifiedAt } : {}),
      tags: article.tags?.filter(Boolean),
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description,
      images: images.map((image) => image.url),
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
    // Image de synthèse déclarée aux moteurs (vocabulaire IPTC).
    ...(isGeneratedImageUrl(article.imageUrl) ? { digitalSourceType: "https://schema.org/TrainedAlgorithmicMediaDigitalSource", creator: { "@type": "Organization", name: "Bobo News" } } : {}),
    ...(isArchive ? { acquireLicensePage: "https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia" } : {}),
  };
}

function absoluteUrl(value: string) {
  return value.startsWith("/") ? `${SITE_URL}${value}` : value;
}

export function isValidDate(value?: string) {
  return Boolean(value && Number.isFinite(new Date(value).getTime()));
}
