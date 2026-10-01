import { callWorker } from "./worker-api";
import { ensureArticleImage } from "./google-images-scraper";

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
    result.errors.push(draftsRes.message ?? "Impossible de rÃ©cupÃ©rer les brouillons.");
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
    let imageCredit = (draft.image_credit ?? "").trim();

    const reasons: string[] = [];

    if (!title) {
      reasons.push("Titre manquant");
    }
    if (!slug) {
      reasons.push("Slug manquant");
    }

    const ALLOWED_CATEGORIES = ["france", "international", "tech", "sport", "politique", "science", "culture"];
    if (!category || !ALLOWED_CATEGORIES.includes(category.toLowerCase())) {
      reasons.push("CatÃ©gorie absente ou incorrecte");
    }
    if (qualityScore < 70 || qualityScore === 45) {
      reasons.push(`Score de qualitÃ© insuffisant (${qualityScore}/100)`);
    }

    if (!content) {
      reasons.push("Contenu absent");
    } else if (content.length < 5000) {
      reasons.push(`Contenu trop court : ${content.length} caractÃ¨res (minimum 5 000 requis)`);
    }
    const isStoredImage = imageUrl.startsWith("/media/");
    if (!isStoredImage || !imageAlt) {
      try {
        const downloaded = await ensureArticleImage({
          id: String(draft.id),
          slug,
          title,
          category,
          tags: draft.tags ?? [],
          excerpt: draft.excerpt,
        });

        const persisted = downloaded.path
          ? { 
              imageUrl: downloaded.path, 
              imageAlt: title, 
              imageSource: "wikimedia", 
              imageKind: "specific",
              imageCredit: downloaded.artist && downloaded.artist !== "Unknown" ? `${downloaded.artist} (${downloaded.license})` : undefined
            }
          : undefined;

        if (persisted?.imageUrl) {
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
            reasons.push(`Image Wikimedia trouvÃ©e mais sauvegarde impossible : ${patchResult.message ?? "erreur Worker"}`);
          } else {
            imageUrl = persisted.imageUrl;
            imageAlt = persisted.imageAlt;
            imageCredit = persisted.imageCredit ?? imageCredit;
          }
        }
      } catch (error) {
        console.error("[Wikimedia Images] Ã©chec non bloquant", error);
      }
    }

    // Si aucune image n'a pu Ãªtre trouvÃ©e, on assigne un fallback propre.
    if (!imageUrl || !imageUrl.startsWith("/media/")) {
      const { getFallbackImageForArticle } = await import("@/lib/article-image");
      const fallbackData = getFallbackImageForArticle({ id: String(draft.id), slug, title, category: category as import("@/lib/types").CategorySlug, tags: draft.tags ?? [], sourceName: undefined });
      
      const patchResult = await callWorker(`/articles/${encodeURIComponent(String(draft.id))}`, {
        method: "PATCH",
        body: JSON.stringify({
          imageUrl: fallbackData.imageUrl,
          imageAlt: title,
          imageCredit: fallbackData.credit,
          imageSource: "local-fallback",
          imageKind: "fallback"
        }),
      });
      if (!patchResult.ok) {
        reasons.push(`Erreur de sauvegarde fallback : ${patchResult.message ?? "erreur Worker"}`);
      } else {
        imageUrl = fallbackData.imageUrl;
        imageAlt = title;
      }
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



