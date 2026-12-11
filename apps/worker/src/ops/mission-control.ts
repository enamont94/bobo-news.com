/**
 * Mission Control : calculs purs à partir des compteurs déjà relevés (aucune lecture
 * supplémentaire) — projection quotidienne, ventilation par fonctionnalité, cache.
 */
import { D1_CRITICAL_THRESHOLD, D1_DAILY_ROW_LIMIT, D1_ECONOMY_THRESHOLD, D1_PROTECT_THRESHOLD, D1_SUSPEND_THRESHOLD, D1_WARN_THRESHOLD, featureBudget, featureLabel } from "../cache/d1-budget";

export type FeatureRow = { day: string; feature: string; rows_read: number; calls: number };

export const THRESHOLDS = {
  warn: D1_WARN_THRESHOLD, economy: D1_ECONOMY_THRESHOLD, suspend: D1_SUSPEND_THRESHOLD,
  protect: D1_PROTECT_THRESHOLD, critical: D1_CRITICAL_THRESHOLD, limit: D1_DAILY_ROW_LIMIT,
};

/** Projection sur 24 h au rythme moyen observé depuis minuit UTC (au moins 30 min de recul). */
export function projectDaily(rowsRead: number, now = new Date()) {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const elapsed = Math.max(30 * 60_000, now.getTime() - midnight);
  return Math.round(rowsRead * (86_400_000 / elapsed));
}

/** Lectures du jour par fonctionnalité (les compteurs « cache:… » sont traités à part). */
export function featureBreakdown(rows: FeatureRow[], day: string) {
  return rows
    .filter((row) => row.day === day && !row.feature.startsWith("cache:"))
    .map((row) => ({ key: row.feature, label: featureLabel(row.feature), rowsRead: Number(row.rows_read), calls: Number(row.calls), budget: featureBudget(row.feature), overBudget: Number(row.rows_read) >= featureBudget(row.feature) }))
    .sort((a, b) => b.rowsRead - a.rowsRead);
}

/** Taux de réponses servies sans lire D1 (mémoire, lectures mutualisées, copies R2). */
export function cacheStats(rows: FeatureRow[], day: string) {
  const counts: Record<string, number> = {};
  for (const row of rows) if (row.day === day && row.feature.startsWith("cache:")) counts[row.feature.slice(6)] = Number(row.calls);
  const avoidedKinds = ["memory", "coalesced", "snapshot", "snapshot-fallback", "catalog-memory", "catalog-r2", "catalog-r2-stale", "catalog-memory-stale"];
  const missKinds = ["live", "catalog-delta", "catalog-rebuild", "miss-error"];
  const hits = avoidedKinds.reduce((sum, kind) => sum + (counts[kind] ?? 0), 0);
  const misses = missKinds.reduce((sum, kind) => sum + (counts[kind] ?? 0), 0);
  return { counts, hits, misses, hitRate: hits + misses ? Math.round((1000 * hits) / (hits + misses)) / 10 : null, avoidedRequests: hits };
}
