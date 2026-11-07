import { getEditorialPipelineData, mutateAdminWorker } from "@/services/editorial-admin.service";

export type PublishReadyResult = {
  ok: boolean;
  dryRun: boolean;
  publishedCount: number;
  blockedCount: number;
  processedCount: number;
  remainingCount: number;
  stoppedEarly: boolean;
  details: { id?: string | number; slug?: string; published: boolean; reason?: string }[];
  error?: string;
};

export async function publishReadyArticles({ dryRun, limit }: { dryRun?: boolean; limit?: number }): Promise<PublishReadyResult> {
  const result: PublishReadyResult = {
    ok: true, dryRun: !!dryRun, publishedCount: 0, blockedCount: 0,
    processedCount: 0, remainingCount: 0, stoppedEarly: false, details: [],
  };
  const startedAt = Date.now();
  try {
    const pipeline = await getEditorialPipelineData();
    if (pipeline.errors.some(error => error.includes("/drafts"))) {
      throw new Error("Impossible de vérifier les brouillons. Réessayez après avoir vérifié la connexion au service.");
    }
    const publishable = pipeline.publishableDrafts || [];
    result.remainingCount = publishable.length;
    const batchSize = typeof limit === "number" && Number.isFinite(limit) ? Math.max(1, Math.min(20, Math.floor(limit))) : publishable.length;
    const batch = publishable.slice(0, batchSize);
    if (dryRun) {
      return { ...result, details: batch.map(draft => ({ id: draft.id, slug: draft.slug, published: false, reason: "Simulation" })) };
    }
    for (const draft of batch) {
      if (Date.now() - startedAt >= 60_000) {
        result.stoppedEarly = true;
        break;
      }
      const payload: { id?: number; slug?: string } = {};
      if (draft.id) payload.id = Number(draft.id);
      if (draft.slug) payload.slug = draft.slug;
      const response = await mutateAdminWorker<{ ok?: boolean; changed?: number }>("/publish", payload, {
        successMessage: "Article publié.",
        emptyChangeMessage: "Aucun article publié.",
      }, AbortSignal.timeout(15_000));
      result.processedCount++;
      result.remainingCount--;
      if (response.ok) {
        result.publishedCount++;
        result.details.push({ id: draft.id, slug: draft.slug, published: true });
      } else {
        result.blockedCount++;
        result.details.push({ id: draft.id, slug: draft.slug, published: false, reason: response.message });
        result.stoppedEarly = true;
        break;
      }
    }
    return result;
  } catch (error) {
    return { ...result, ok: false, error: error instanceof Error ? error.message : "Erreur lors de la publication." };
  }
}
