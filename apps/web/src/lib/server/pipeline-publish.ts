import { callWorker } from "./worker-api";
import { resolveBestArticleImage } from "@/lib/article-image-resolver";
import type { CategorySlug } from "@/lib/types";
import { downloadArticleImage } from "./article-image-storage";

export type PublishResult = {
  publishedCount: number;
  ignoredCount: number;
  ignoredReasons: Record<string, string[]>;
  errors: string[];
};

interface DraftRow {
  id: number;
  status: string;
  title?: string;
  slug?: string;
  content?: string;
  category?: string;
  quality_score?: number;
  image_url?: string;
  image_alt?: string;
  image_kind?: string;
  image_source?: string;
  image_credit?: string;
  tags?: string[];
  source_name?: string;
  source_url?: string;
  excerpt?: string;
}

export async function publishAllConformantDrafts(): Promise<PublishResult> {
  const result: PublishResult = {
    publishedCount: 0,
    ignoredCount: 0,
    ignoredReasons: {},
    errors: [],
  };

  // 1. Fetch drafts from the worker
  const draftsRes = await callWorker<DraftRow[]>("/drafts?limit=100", { method: "GET" });

  if (!draftsRes.ok || !draftsRes.data) {
    result.errors.push(draftsRes.message ?? "Impossible de récupérer les brouillons.");
    return result;
  }

  const drafts = draftsRes.data;

  // 2. Filter drafts for publication
  for (const draft of drafts) {
    // Only publish drafts that are not already published
    if (draft.status === "published") {
      continue;
    }

    const title = (draft.title ?? "").trim();
    const slug = (draft.slug ?? "").trim();
    const content = (draft.content ?? "").trim();
    const category = (draft.category ?? "").trim();
    const qualityScore = draft.quality_score ?? 0;
    let imageUrl = (draft.image_url ?? "").trim();
    let imageAlt = (draft.image_alt ?? "").trim();
    let imageKind = (draft.image_kind ?? "").trim();

    const reasons: string[] = [];

    if (!title) {
      reasons.push("Titre manquant");
    }
    if (!slug) {
      reasons.push("Slug manquant");
    }

    const ALLOWED_CATEGORIES = ["france", "international", "tech", "sport", "politique", "science", "culture"];
    if (!category || !ALLOWED_CATEGORIES.includes(category.toLowerCase())) {
      reasons.push("Catégorie absente ou incorrecte");
    }
    if (qualityScore < 70 || qualityScore === 45) {
      reasons.push(`Score de qualité insuffisant (${qualityScore}/100)`);
    }

    if (!content) {
      reasons.push("Contenu absent");
    } else if (content.length < 10000) {
      reasons.push(`Contenu trop court : ${content.length} caractères (minimum 10 000 requis)`);
    }
    const isRootRelative = imageUrl.startsWith("/") && !imageUrl.startsWith("//");
    const isValidUrl = isRootRelative || imageUrl.startsWith("https://");
    if (!isValidUrl || !imageAlt || imageKind === "fallback") {
      try {
        const resolved = await resolveBestArticleImage({
          id: String(draft.id),
          slug,
          title,
          category: category.toLowerCase() as CategorySlug,
          tags: draft.tags ?? [],
          sourceName: draft.source_name,
          sourceUrl: draft.source_url,
          excerpt: draft.excerpt,
          imageUrl: undefined,
          imageAlt: undefined,
          imageCredit: undefined,
          imageSource: undefined,
          imageKind: undefined,
        }, { forceSearch: true });

        let persisted = resolved;
        if (resolved.provider === "serper" && resolved.imageUrl) {
          const downloaded = await downloadArticleImage(String(draft.id), {
            url: resolved.imageUrl,
            thumbnailUrl: resolved.candidates?.[resolved.candidates.length - 1],
            alt: resolved.imageAlt,
            source: "serper",
            query: title,
            httpStatus: 200,
            candidates: resolved.candidates ?? [resolved.imageUrl],
            rightsStatus: "pending_review",
          });
          if (downloaded.downloaded) persisted = { ...resolved, imageUrl: downloaded.path, imageKind: "specific" };
        }

        if (persisted.imageUrl && persisted.imageKind === "specific") {
          const patchResult = await callWorker(`/articles/${encodeURIComponent(String(draft.id))}`, {
            method: "PATCH",
            body: JSON.stringify({
              imageUrl: persisted.imageUrl,
              imageAlt: persisted.imageAlt,
              imageCredit: persisted.imageCredit,
              imageSource: persisted.imageSource,
              imageKind: persisted.imageKind,
            }),
          });
          if (!patchResult.ok) {
            reasons.push(`Image Serper trouvée mais sauvegarde impossible : ${patchResult.message ?? "erreur Worker"}`);
          } else {
            imageUrl = persisted.imageUrl;
            imageAlt = persisted.imageAlt;
            imageKind = persisted.imageKind;
          }
        }
      } catch (error) {
        reasons.push(`Recherche Serper impossible : ${error instanceof Error ? error.message : "erreur inconnue"}`);
      }
    }

    const finalIsValid = (imageUrl.startsWith("/") && !imageUrl.startsWith("//")) || imageUrl.startsWith("https://");
    if (!finalIsValid || !imageAlt || imageKind === "fallback") {
      reasons.push("Image absente, non conforme ou de type fallback");
    }

    const draftName = title || slug || `Brouillon #${draft.id}`;

    if (reasons.length > 0) {
      result.ignoredCount++;
      result.ignoredReasons[draftName] = reasons;
      continue;
    }

    // 3. Publish draft by sending id and slug in the JSON body
    const pubRes = await callWorker<{ ok: boolean; changed: number }>("/publish", {
      method: "POST",
      body: JSON.stringify({ id: draft.id, slug: draft.slug }),
    });

    if (pubRes.ok) {
      result.publishedCount++;
    } else {
      result.errors.push(`Erreur de publication pour "${draftName}" : ${pubRes.message || "Erreur Worker"}`);
    }
  }

  return result;
}
