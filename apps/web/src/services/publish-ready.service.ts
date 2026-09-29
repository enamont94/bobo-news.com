import { getEditorialPipelineData, mutateAdminWorker } from "@/services/editorial-admin.service";

export type PublishReadyResult = {
  ok: boolean;
  dryRun: boolean;
  publishedCount: number;
  blockedCount: number;
  details: { id?: string | number; slug?: string; published: boolean; reason?: string }[];
  error?: string;
};

export async function publishReadyArticles({ dryRun }: { dryRun?: boolean }): Promise<PublishReadyResult> {
  try {
    const pipeline = await getEditorialPipelineData();
    const publishable = pipeline.publishableDrafts || [];
    const total = publishable.length;
    if (dryRun) {
      return { ok: true, dryRun: true, publishedCount: 0, blockedCount: total, details: publishable.map(d => ({ id: d.id, slug: d.slug, published: false, reason: "dry run" })) };
    }
    const results: PublishReadyResult["details"] = [];
    let publishedCount = 0;
    for (const draft of publishable) {
      const payload: { id?: number; slug?: string } = {};
      if (draft.id) payload.id = Number(draft.id);
      if (draft.slug) payload.slug = draft.slug;
      const res = await mutateAdminWorker<{ ok?: boolean; changed?: number }>("/publish", payload, {
        successMessage: "Draft publié.",
        emptyChangeMessage: "Aucun draft publié.",
      });
      if (res.ok) {
        publishedCount++;
        results.push({ id: draft.id, slug: draft.slug, published: true });
      } else {
        results.push({ id: draft.id, slug: draft.slug, published: false, reason: res.message });
      }
    }
    return { ok: true, dryRun: false, publishedCount, blockedCount: total - publishedCount, details: results };
  } catch (error) {
    return { ok: false, dryRun: !!dryRun, publishedCount: 0, blockedCount: 0, details: [], error: error instanceof Error ? error.message : "Erreur inconnue." };
  }
}
