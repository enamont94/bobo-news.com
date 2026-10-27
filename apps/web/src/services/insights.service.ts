import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";
import { getCategoryLabel } from "@/config/categories";
import { callWorkerAdmin } from "@/lib/worker-admin";
import { articleSeoTag } from "@/services/article-seo.service";
import { generateEditorialDraft } from "@/services/editorial-admin.service";

export type Trend = { value: number; previous: number | null };

export type InsightsMetrics = {
  periodDays: number;
  generatedAt: string;
  kpis: { pageViews: Trend; sessions: Trend; visitors: Trend; articlesPublished: Trend; viewsPerArticle: Trend; podcastPlays: Trend };
  daily: Array<{ day: string; views: number }>;
  topArticles: Array<{ slug: string; title: string; views: number; category: string }>;
  categories: Array<{ category: string; label: string; articles: number; views: number; viewsPerArticle: number }>;
  sources: Array<{ source: string; visits: number }>;
  devices: Array<{ device: string; views: number }>;
  readyDrafts: number;
  writers: WriterStats[];
};

export type WriterStats = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  lastPublishedAt: string | null;
  publishedTotal: number;
  publishedPeriod: number;
  pending: number;
  changesRequested: number;
  viewsPeriod: number;
  viewsTotal: number;
  viewsPerArticle: number;
  bestArticle: { slug: string; title: string; views: number } | null;
};

export type RecommendationAction =
  | { type: "update_article_seo"; slug: string; seoTitle: string; seoDescription: string }
  | { type: "generate_article"; category: string }
  | { type: "publish_ready_drafts" };

export type InsightRecommendation = {
  id: string;
  title: string;
  rationale: string;
  impact: "fort" | "moyen" | "faible";
  action: RecommendationAction | null;
  status: "pending" | "applying" | "applied" | "failed" | "dismissed" | "done";
  result: string | null;
  decidedAt: string | null;
};

export type InsightReport = {
  id: string;
  periodDays: number;
  summary: string;
  highlights: string[];
  source: string;
  createdAt: string;
  metrics: InsightsMetrics;
  recommendations: InsightRecommendation[];
};

export async function getInsights(days: number) {
  const [metrics, latest] = await Promise.all([
    callWorkerAdmin<{ metrics?: InsightsMetrics }>(`/admin/insights/metrics?days=${days}`),
    callWorkerAdmin<{ report?: InsightReport | null; history?: InsightRecommendation[] }>("/admin/insights/latest"),
  ]);
  return {
    metrics: metrics.data.metrics ?? null,
    report: latest.data.report ?? null,
    history: latest.data.history ?? [],
    error: metrics.ok ? undefined : metrics.data.error ?? "Indicateurs indisponibles.",
  };
}

export async function getWriterStats(days: number) {
  const result = await callWorkerAdmin<{ writers?: WriterStats[] }>(`/admin/writers/stats?days=${days}`);
  return { writers: result.data.writers ?? [], error: result.ok ? undefined : result.data.error ?? "Statistiques indisponibles." };
}

/** Exécute l'action d'une recommandation (liste fermée, paramètres déjà vérifiés par le Worker). */
async function runAction(action: RecommendationAction): Promise<{ ok: boolean; message: string }> {
  switch (action.type) {
    case "update_article_seo": {
      const result = await callWorkerAdmin(`/admin/article-seo/${encodeURIComponent(action.slug)}`, {
        method: "PUT",
        body: JSON.stringify({ seoTitle: action.seoTitle, seoDescription: action.seoDescription }),
      });
      if (!result.ok) return { ok: false, message: result.data.error ?? "Mise à jour impossible." };
      revalidateTag(articleSeoTag(action.slug), { expire: 0 });
      revalidatePath(`/articles/${action.slug}`);
      return { ok: true, message: `Titre et description de partage mis à jour pour /articles/${action.slug}.` };
    }
    case "generate_article": {
      const result = await generateEditorialDraft({ category: getCategoryLabel(action.category) || action.category, limit: 1 });
      return result.ok
        ? { ok: true, message: `Rédaction d'un article ${getCategoryLabel(action.category)} lancée ; il sera relu avant publication.` }
        : { ok: false, message: /cluster/i.test(result.message ?? "") ? `Aucun nouveau sujet d'actualité en ${getCategoryLabel(action.category)} pour le moment : relancez l'analyse plus tard.` : result.message ?? "Rédaction impossible pour le moment." };
    }
    case "publish_ready_drafts": {
      const result = await callWorkerAdmin<{ published?: number; publishedCount?: number }>("/admin/editorial/publish-conformant", { method: "POST", body: "{}" }, 120_000);
      if (!result.ok) return { ok: false, message: result.data.error ?? "Publication impossible." };
      const count = result.data.published ?? result.data.publishedCount;
      revalidatePath("/");
      return { ok: true, message: typeof count === "number" ? `${count} article(s) publié(s).` : "Brouillons prêts publiés." };
    }
  }
}

async function decide(id: string, decision: string, result?: string) {
  return callWorkerAdmin<{ recommendation?: InsightRecommendation }>(`/admin/insights/recommendations/${encodeURIComponent(id)}`, {
    method: "POST",
    body: JSON.stringify({ decision, ...(result ? { result } : {}) }),
  });
}

/** « Oui » : l'action est réservée (une seule application possible), exécutée, puis son résultat enregistré. */
export async function applyRecommendation(id: string) {
  const claim = await decide(id, "claim");
  const recommendation = claim.data.recommendation;
  if (!claim.ok || !recommendation) return { ok: false, status: claim.status, error: claim.data.error ?? "Recommandation introuvable.", recommendation };
  if (!recommendation.action) {
    const done = await decide(id, "failed", "Conseil sans action automatique : à appliquer à la main.");
    return { ok: false, status: 422, error: "Ce conseil s'applique à la main.", recommendation: done.data.recommendation };
  }
  let outcome: { ok: boolean; message: string };
  try {
    outcome = await runAction(recommendation.action);
  } catch (error) {
    outcome = { ok: false, message: error instanceof Error ? error.message : "Erreur pendant l'application." };
  }
  const saved = await decide(id, outcome.ok ? "applied" : "failed", outcome.message);
  return { ok: outcome.ok, status: outcome.ok ? 200 : 502, error: outcome.ok ? undefined : outcome.message, recommendation: saved.data.recommendation };
}

export async function dismissRecommendation(id: string, decision: "dismissed" | "done") {
  const result = await decide(id, decision);
  return { ok: result.ok, status: result.status, error: result.data.error, recommendation: result.data.recommendation };
}
