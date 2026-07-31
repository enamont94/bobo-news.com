import { getCategoryLabel } from "@/config/categories";
import { getArticleImage, isValidArticleImageUrl } from "@/lib/article-image";
import { getArticleContentLength, MIN_PUBLISHED_ARTICLE_CHARACTERS } from "@/lib/editorial-rules";
import { normalizeArticleMarkdown, isSafeUrl } from "@/lib/markdown";
import type { Article, ArticleImageKind, CategorySlug } from "@/lib/types";

export type PublicationValidationInput = {
  title?: string;
  slug?: string;
  excerpt?: string;
  chapo?: string;
  category?: string;
  content?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
  imageSource?: string;
  imageKind?: string;
  publishedAt?: string;
  updatedAt?: string;
  sourceName?: string;
  sourceUrl?: string;
  tags?: string[];
};

export type ValidationIssue = {
  code: string;
  severity: "error" | "warning";
  message: string;
};

export type ArticleValidationResult = {
  ok: boolean;
  issues: ValidationIssue[];
  normalizedMarkdown: string;
  contentLength: number;
};

const CATEGORY_SLUGS = new Set<CategorySlug>(["france", "international", "tech", "sport", "politique", "science", "culture"]);
const FAKE_CONTENT = /lorem ipsum|contenu fictif|texte de remplacement|placeholder|à compléter|a completer/i;
const UNSAFE_OR_BROKEN_LINK = /\[[^\]]*\]\((?:javascript:|data:|vbscript:)/i;

export function validateArticleForPublication(input: PublicationValidationInput): ArticleValidationResult {
  const issues: ValidationIssue[] = [];
  const title = input.title?.trim() ?? "";
  const excerpt = (input.chapo ?? input.excerpt ?? "").trim();
  const content = input.content?.trim() ?? "";
  const normalizedMarkdown = normalizeArticleMarkdown(content, title);
  const contentLength = getArticleContentLength(content);

  const error = (code: string, message: string) => issues.push({ code, severity: "error", message });
  const warning = (code: string, message: string) => issues.push({ code, severity: "warning", message });

  if (!title) error("missing_title", "Titre absent.");
  if (!input.slug?.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug.trim())) error("invalid_slug", "Slug absent ou invalide.");
  if (!excerpt) error("missing_chapo", "Chapô ou résumé absent.");
  if (!input.category || !CATEGORY_SLUGS.has(input.category as CategorySlug)) error("invalid_category", `Catégorie invalide : ${getCategoryLabel(input.category as CategorySlug) || "inconnue"}.`);
  if (contentLength < MIN_PUBLISHED_ARTICLE_CHARACTERS) error("content_too_short", `Contenu trop court : ${contentLength} caractères, minimum ${MIN_PUBLISHED_ARTICLE_CHARACTERS}.`);
  if (!input.publishedAt || !Number.isFinite(new Date(input.publishedAt).getTime())) error("invalid_date", "Date de publication absente ou invalide.");
  if (FAKE_CONTENT.test(`${title}\n${excerpt}\n${content}`)) error("fake_content", "Contenu factice ou placeholder détecté.");

  const rawH1Count = (content.match(/^#\s+/gm) ?? []).length;
  if (rawH1Count > 0) warning("h1_normalized", "Un H1 présent dans le Markdown sera supprimé ou converti en H2.");

  const headingLevels = [...normalizedMarkdown.matchAll(/^(#{2,4})\s+/gm)].map((match) => match[1].length);
  for (let index = 1; index < headingLevels.length; index += 1) {
    if ((headingLevels[index] ?? 2) - (headingLevels[index - 1] ?? 2) > 1) {
      error("heading_order", "L’ordre des titres saute un niveau.");
      break;
    }
  }

  if (UNSAFE_OR_BROKEN_LINK.test(content)) error("invalid_link", "Lien Markdown dangereux ou mal formé détecté.");
  for (const link of content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
    if (!isSafeUrl(link[1]?.trim() ?? "")) error("unsafe_link", `URL non autorisée : ${link[1]}`);
  }

  const image = getArticleImage(toArticleImageInput(input));
  if (!image.src || !image.alt.trim()) error("missing_image", "Image principale ou texte alternatif absent.");
  if (image.isFallback) warning("fallback_image", "Une illustration éditoriale de catégorie sera utilisée.");
  if (input.imageUrl && !isValidArticleImageUrl(input.imageUrl)) warning("invalid_image_url", "L’URL fournie sera remplacée par le fallback éditorial.");
  if (input.imageUrl && !input.imageCredit?.trim() && !input.imageSource?.trim()) warning("missing_image_credit", "Source ou crédit de l’image principale absent.");

  const markdownImages = [...normalizedMarkdown.matchAll(/!\[[^\]]*\]\((\S+)/g)].map((match) => normalizeImageKey(match[1] ?? ""));
  const uniqueMarkdownImages = new Set(markdownImages);
  if (uniqueMarkdownImages.size !== markdownImages.length) error("duplicate_images", "Images secondaires dupliquées dans l’article.");
  if (markdownImages.includes(normalizeImageKey(image.src))) error("duplicate_primary_image", "L’image principale est répétée dans le corps de l’article.");

  if (!input.sourceName?.trim() && !input.sourceUrl?.trim()) warning("missing_source", "Source éditoriale non renseignée.");
  if (input.sourceUrl && !isSafeUrl(input.sourceUrl)) error("unsafe_source_url", "URL source non autorisée.");

  return { ok: !issues.some((issue) => issue.severity === "error"), issues, normalizedMarkdown, contentLength };
}

export function logArticleValidation(slug: string | undefined, result: ArticleValidationResult) {
  const prefix = `[Editorial validation${slug ? `:${slug}` : ""}]`;
  const errors = result.issues.filter((issue) => issue.severity === "error");
  const warnings = result.issues.filter((issue) => issue.severity === "warning");
  if (errors.length) console.error(prefix, errors);
  if (warnings.length) console.warn(prefix, warnings);
  return result;
}

function toArticleImageInput(input: PublicationValidationInput): Article {
  return {
    id: "validation",
    title: input.title ?? "Article",
    slug: input.slug ?? "article",
    excerpt: input.excerpt ?? input.chapo ?? "",
    content: input.content ?? "",
    category: (CATEGORY_SLUGS.has(input.category as CategorySlug) ? input.category : "france") as CategorySlug,
    imageUrl: input.imageUrl,
    imageAlt: input.imageAlt,
    imageCredit: input.imageCredit,
    imageSource: input.imageSource,
    imageKind: input.imageKind as ArticleImageKind | undefined,
    tags: input.tags,
    readingTime: 1,
    status: "draft",
  };
}

function normalizeImageKey(value: string) {
  try {
    return new URL(value, "https://bobo-news.com").toString().replace(/[?&](?:w|width|h|height)=\d+/gi, "").toLowerCase();
  } catch {
    return value.trim().toLowerCase();
  }
}
