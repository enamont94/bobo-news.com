import { callWorker } from "./worker-api";

export type PublishResult = {
  publishedCount: number;
  ignoredCount: number;
  ignoredReasons: Record<string, string[]>;
  errors: string[];
};

type DraftRow = {
  id: number;
  status: string;
  title?: string;
  slug?: string;
};

/** The Worker owns source, factual, structural and image-rights validation. */
export async function publishAllConformantDrafts(): Promise<PublishResult> {
  const result: PublishResult = { publishedCount: 0, ignoredCount: 0, ignoredReasons: {}, errors: [] };
  const drafts = await callWorker<DraftRow[]>("/drafts?limit=100", { method: "GET" });
  if (!drafts.ok || !Array.isArray(drafts.data)) {
    result.errors.push(drafts.message ?? "Impossible de récupérer les brouillons.");
    return result;
  }

  for (const draft of drafts.data.filter((item) => item.status === "draft")) {
    const response = await callWorker<{ ok?: boolean; changed?: number; error?: string }>("/publish", {
      method: "POST",
      body: JSON.stringify({ id: draft.id, slug: draft.slug }),
    });
    if (response.ok && response.data?.ok !== false && (response.data?.changed ?? 0) > 0) {
      result.publishedCount++;
    } else {
      const name = draft.title || draft.slug || `Brouillon #${draft.id}`;
      result.ignoredCount++;
      result.ignoredReasons[name] = [response.data?.error ?? response.message ?? "Contrôle qualité non satisfait."];
    }
  }
  return result;
}
