import type { Article, CategorySlug } from "@/lib/types";
import { isValidArticleImageUrl } from "@/lib/article-image";
import { CATEGORY_SLUGS } from "@/lib/article-utils";

/**
 * Regle editoriale bloquante Bobo News : un article publie doit faire au minimum
 * 10 000 caracteres. En dessous, il ne peut pas etre publie automatiquement et
 * reste en brouillon / incomplet. Source unique de verite cote web.
 */
export const MIN_PUBLISHED_ARTICLE_CHARACTERS = 10000;
export const TARGET_ARTICLE_MIN_CHARACTERS = 10000;
export const TARGET_ARTICLE_MAX_CHARACTERS = 15000;

/** Longueur de contenu normalisee (caracteres utiles, espaces de bord retires). */
export function getArticleContentLength(content?: string) {
  return (content ?? "").trim().length;
}

/** Vrai si le contenu atteint le minimum editorial publiable. */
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

/**
 * Liste les problemes qui empechent une publication propre :
 * - "too-short" : contenu sous le minimum de 10 000 caracteres (bloquant).
 * - "missing-image" : aucune image reelle exploitable (le fallback editorial
 *   reste affiche, mais la redaction doit le savoir).
 */
export function getArticlePublicationIssues(
  article: Pick<Article, "content" | "imageUrl" | "imageKind">,
): ArticlePublicationIssue[] {
  const issues: ArticlePublicationIssue[] = [];

  const tooShort = !isArticleLongEnough(article.content);
  const noImage = !isValidArticleImageUrl(article.imageUrl) || article.imageKind === "fallback";

  if (tooShort && noImage) {
    issues.push("too-short");
    issues.push("missing-image");
  }

  return issues;
}

export function formatMinCharacters() {
  return MIN_PUBLISHED_ARTICLE_CHARACTERS.toLocaleString("fr-FR");
}

/**
 * Une zone image est toujours affichable côté public : `ArticleImage` rend un
 * fallback éditorial de catégorie quand aucune image réelle valide n'existe,
 * et bascule dessus via onError si l'image casse. On considère donc l'image
 * comme affichable dès lors que la catégorie est connue (fallback garanti) ou
 * qu'une vraie image valide est présente.
 */
export function hasDisplayableImage(
  article: Pick<Article, "imageUrl" | "category">,
): boolean {
  if (isValidArticleImageUrl(article.imageUrl)) {
    return true;
  }

  return (CATEGORY_SLUGS as readonly string[]).includes(article.category);
}

/**
 * Règle de visibilité publique : un article n'apparaît sur le site public que
 * s'il est publié, complet (>= 10 000 caractères), doté d'une image affichable,
 * d'une catégorie valide, d'un titre et d'un chapô/excerpt. Les articles courts
 * (données legacy, drafts incomplets) sont filtrés même s'ils sont `published`.
 */
const REAL_IMAGE_KINDS: string[] = ["source", "opengraph", "wikimedia", "pexels", "unsplash", "google_custom", "bing"];

export function isArticlePublishable(
  article: Pick<Article, "status" | "content" | "imageUrl" | "imageKind" | "category" | "title" | "excerpt">,
): boolean {
  if (article.status !== "published") {
    return false;
  }

  if (!(CATEGORY_SLUGS as readonly string[]).includes(article.category)) {
    return false;
  }

  if (!article.title?.trim() || !article.excerpt?.trim()) {
    return false;
  }

  const hasLongContent = isArticleLongEnough(article.content);
  const hasRealImage = isValidArticleImageUrl(article.imageUrl) && (!article.imageKind || REAL_IMAGE_KINDS.includes(article.imageKind));

  if (!hasLongContent || !hasRealImage) {
    return false;
  }

  return true;
}

export function getUnpublishableReason(
  article: Pick<Article, "status" | "content" | "imageUrl" | "imageKind" | "category" | "title" | "excerpt">,
): string | undefined {
  if (article.status !== "published") {
    return "Article non publié.";
  }
  if (!article.title?.trim() || !article.excerpt?.trim()) {
    return "Titre ou chapô manquant.";
  }
  if (!(CATEGORY_SLUGS as readonly string[]).includes(article.category as CategorySlug)) {
    return "Catégorie invalide.";
  }

  const tooShort = !isArticleLongEnough(article.content);
  const noRealImage = !isValidArticleImageUrl(article.imageUrl) || (!!article.imageKind && !REAL_IMAGE_KINDS.includes(article.imageKind));

  if (tooShort) {
    return `Article trop court : ${getArticleContentLength(article.content)} / ${MIN_PUBLISHED_ARTICLE_CHARACTERS} caractères.`;
  }
  if (noRealImage) {
    return "Image absente ou non conforme (stock/fallback).";
  }
  return undefined;
}
