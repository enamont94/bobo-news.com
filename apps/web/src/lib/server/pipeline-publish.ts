import { resolveCategory } from "@bobo/categories";
﻿import { callWorker } from "./worker-api";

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
    const imageUrl = (draft.image_url ?? "").trim();

    const reasons: string[] = [];

    if (!title) {
      reasons.push("Titre manquant");
    }
    if (!slug) {
      reasons.push("Slug manquant");
    }

    if (!category || !resolveCategory(category)) {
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
    // Pas d'image propre à l'article : il n'est pas publié. Le Worker en prépare une
    // (illustration ou photo vérifiée) ; aucune image de rubrique n'est substituée.
    if (!imageUrl) reasons.push("Image en attente : illustration ou photo vérifiée requise");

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



