import type { Article } from "@/lib/types";
import { isValidArticleImageUrl } from "@/lib/article-image";
import { CATEGORY_SLUGS } from "@/lib/article-utils";

/** Absolute minimum: articles below this are never public. */
export const MIN_PUBLIC_ARTICLE_LENGTH = 5000;
/** Target minimum: articles below this get a warning but can be published if quality is sufficient. */
export const TARGET_ARTICLE_MIN_CHARACTERS = 10000;
/** Target maximum: articles above this are flagged as potentially too long. */
export const TARGET_ARTICLE_MAX_CHARACTERS = 15000;

/** @deprecated Use MIN_PUBLIC_ARTICLE_LENGTH instead */
export const MIN_PUBLISHED_ARTICLE_CHARACTERS = MIN_PUBLIC_ARTICLE_LENGTH;

export function getArticleContentLength(content?: string) {
  return (content ?? "").trim().length;
}

export function isArticleLongEnough(content?: string) {
  return getArticleContentLength(content) >= MIN_PUBLISHED_ARTICLE_CHARACTERS;
}

export type ArticleLengthStatus = "too-short" | "in-progress" | "target" | "over-max";

export function getArticleLengthStatus(length: number): ArticleLengthStatus {
  if (length < MIN_PUBLISHED_ARTICLE_CHARACTERS) return "too-short";
  if (length < TARGET_ARTICLE_MIN_CHARACTERS) return "in-progress";
  if (length <= TARGET_ARTICLE_MAX_CHARACTERS) return "target";
  return "over-max";
}

export type ArticlePublicationIssue = "too-short" | "missing-image";

export function getArticlePublicationIssues(
  article: Pick<Article, "content" | "imageUrl" | "imageKind">,
): ArticlePublicationIssue[] {
  const issues: ArticlePublicationIssue[] = [];
  const tooShort = !isArticleLongEnough(article.content);
  const noImage = !isValidArticleImageUrl(article.imageUrl);

  if (tooShort) issues.push("too-short");
  if (noImage) issues.push("missing-image");

  return issues;
}

export function formatMinCharacters() {
  return MIN_PUBLISHED_ARTICLE_CHARACTERS.toLocaleString("fr-FR");
}

export function hasDisplayableImage(
  article: Pick<Article, "imageUrl" | "category">,
): boolean {
  if (isValidArticleImageUrl(article.imageUrl)) {
    return true;
  }

  return (CATEGORY_SLUGS as readonly string[]).includes(article.category);
}

const REAL_IMAGE_KINDS: string[] = ["specific", "source", "opengraph", "wikimedia", "pexels", "unsplash", "serper", "openverse", "stock", "fallback"];

export type ArticleComplianceIssue =
  | "content_too_short"
  | "score_too_low"
  | "missing_image"
  | "fallback_image"
  | "stock_image"
  | "invalid_image_kind"
  | "missing_title"
  | "missing_slug"
  | "invalid_slug"
  | "invalid_category"
  | "missing_excerpt";

export type ArticleCompliance = {
  publicStatus: "visible" | "blocked";
  contentLength: number;
  imageStatus: "conforme" | "manquante" | "fallback" | "stock" | "non conforme";
  issues: ArticleComplianceIssue[];
  reasons: string[];
  isConform: boolean;
};

export const complianceIssueLabels: Record<ArticleComplianceIssue, string> = {
  content_too_short: "Contenu trop court",
  score_too_low: "Score qualite insuffisant",
  missing_image: "Image manquante",
  fallback_image: "Image fallback detectee",
  stock_image: "Image stock generique",
  invalid_image_kind: "Image non conforme",
  missing_title: "Titre manquant",
  missing_slug: "Slug manquant",
  invalid_slug: "Slug invalide",
  invalid_category: "Categorie invalide",
  missing_excerpt: "Resume manquant",
};

export function getArticleCompliance(
  article: Pick<Article, "title" | "slug" | "category" | "excerpt" | "content" | "imageUrl" | "imageKind" | "score" | "status">,
): ArticleCompliance {
  const issues: ArticleComplianceIssue[] = [];
  const contentLength = getArticleContentLength(article.content);
  const score = article.score ?? 0;
  const hasImage = isValidArticleImageUrl(article.imageUrl);
  const imageKind = article.imageKind;

  if (!article.title?.trim()) issues.push("missing_title");
  if (!article.slug?.trim()) issues.push("missing_slug");
  if (article.slug?.trim() && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug.trim())) issues.push("invalid_slug");
  if (!(CATEGORY_SLUGS as readonly string[]).includes(article.category)) issues.push("invalid_category");
  if (!article.excerpt?.trim()) issues.push("missing_excerpt");
  if (contentLength < MIN_PUBLISHED_ARTICLE_CHARACTERS) issues.push("content_too_short");

  let imageStatus: ArticleCompliance["imageStatus"] = "conforme";
  if (!hasImage) {
    imageStatus = "manquante";
    issues.push("missing_image");
  } else if (imageKind === "fallback") {
    imageStatus = "fallback";
  } else if (!imageKind || !REAL_IMAGE_KINDS.includes(imageKind)) {
    imageStatus = "non conforme";
    issues.push("invalid_image_kind");
  }

  const isConform = article.status === "published" && issues.length === 0;

  return {
    publicStatus: isConform ? "visible" : "blocked",
    contentLength,
    imageStatus,
    issues,
    reasons: issues.map((issue) => complianceIssueLabels[issue]),
    isConform,
  };
}

export function isArticlePublishable(
  article: Pick<Article, "status" | "content" | "imageUrl" | "imageKind" | "category" | "title" | "excerpt" | "slug" | "score">,
): boolean {
  return getArticleCompliance(article).isConform;
}

/** A published row with a validated image is renderable even when editorial
 * length validation is handled separately by the publication workflow. */
export function isArticleVisible(
  article: Pick<Article, "status" | "imageUrl" | "imageKind"> & { publishedAt?: string },
): boolean {
  const published = Date.parse(article.publishedAt ?? "");
  return article.status === "published" && Number.isFinite(published) && published <= Date.now();
}

export function getUnpublishableReason(
  article: Pick<Article, "status" | "content" | "imageUrl" | "imageKind" | "category" | "title" | "excerpt" | "slug" | "score">,
): string | undefined {
  if (article.status !== "published") {
    return "Article non publie.";
  }

  return getArticleCompliance(article).reasons[0];
}

