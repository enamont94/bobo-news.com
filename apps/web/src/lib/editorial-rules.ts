import type { Article } from "@/lib/types";
import { isValidArticleImageUrl } from "@/lib/article-image";

/**
 * Regle editoriale bloquante Bobo News : un article publie doit faire au minimum
 * 10 000 caracteres. En dessous, il ne peut pas etre publie automatiquement et
 * reste en brouillon / incomplet. Source unique de verite cote web.
 */
export const MIN_PUBLISHED_ARTICLE_CHARACTERS = 10000;

/** Longueur de contenu normalisee (caracteres utiles, espaces de bord retires). */
export function getArticleContentLength(content?: string) {
  return (content ?? "").trim().length;
}

/** Vrai si le contenu atteint le minimum editorial publiable. */
export function isArticleLongEnough(content?: string) {
  return getArticleContentLength(content) >= MIN_PUBLISHED_ARTICLE_CHARACTERS;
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

  if (!isArticleLongEnough(article.content)) {
    issues.push("too-short");
  }

  if (!isValidArticleImageUrl(article.imageUrl) || article.imageKind === "fallback") {
    issues.push("missing-image");
  }

  return issues;
}

export function formatMinCharacters() {
  return MIN_PUBLISHED_ARTICLE_CHARACTERS.toLocaleString("fr-FR");
}
