import { RSS, SELECT, PUBLISH } from "./editorial-schedule";
/**
 * Mission Control : calculs purs à partir des compteurs déjà relevés (aucune lecture
 * supplémentaire) — projection quotidienne, ventilation par fonctionnalité, cache.
 */
import { D1_CRITICAL_THRESHOLD, D1_DAILY_ROW_LIMIT, D1_ECONOMY_THRESHOLD, D1_INTERNAL_BUDGET, D1_PROTECT_THRESHOLD, D1_SUSPEND_THRESHOLD, D1_WARN_THRESHOLD, D1_WATCH_THRESHOLD, featureBudget, featureLabel } from "../cache/d1-budget";

export type FeatureRow = { day: string; feature: string; rows_read: number; calls: number };

export const THRESHOLDS = {
  budget: D1_INTERNAL_BUDGET, watch: D1_WATCH_THRESHOLD, warn: D1_WARN_THRESHOLD, economy: D1_ECONOMY_THRESHOLD, suspend: D1_SUSPEND_THRESHOLD,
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
    .filter((row) => row.day === day && !row.feature.includes(":"))
    .map((row) => ({ key: row.feature, label: featureLabel(row.feature), rowsRead: Number(row.rows_read), calls: Number(row.calls), budget: featureBudget(row.feature), overBudget: Number(row.rows_read) >= featureBudget(row.feature) }))
    .sort((a, b) => b.rowsRead - a.rowsRead);
}

/** Taux de réponses servies sans lire D1 (mémoire, lectures mutualisées, copies R2). */
export function cacheStats(rows: FeatureRow[], day: string) {
  const counts: Record<string, number> = {};
  for (const row of rows) if (row.day === day && row.feature.startsWith("cache:")) counts[row.feature.slice(6)] = Number(row.calls);
  const avoidedKinds = ["memory", "coalesced", "snapshot", "snapshot-fresh", "snapshot-fallback", "catalog-memory", "catalog-r2", "catalog-r2-stale", "catalog-memory-stale"];
  const missKinds = ["live", "catalog-delta", "catalog-rebuild", "miss-error"];
  const hits = avoidedKinds.reduce((sum, kind) => sum + (counts[kind] ?? 0), 0);
  const misses = missKinds.reduce((sum, kind) => sum + (counts[kind] ?? 0), 0);
  return { counts, hits, misses, hitRate: hits + misses ? Math.round((1000 * hits) / (hits + misses)) / 10 : null, avoidedRequests: hits };
}

/** Compteurs incrémentaux du pipeline (evt:…) : collecte, publication, images, échecs, CRON. */
export function pipelineStats(rows: FeatureRow[], day: string) {
  const events: Record<string, number> = {};
  for (const row of rows) if (row.day === day && row.feature.startsWith("evt:")) events[row.feature.slice(4)] = Number(row.calls);
  const photo = ["image_external", "image_internal", "image_cache", "image_kept", "image_already-stored"].reduce((sum, key) => sum + (events[key] ?? 0), 0);
  const editorial = events.image_editorial ?? 0;
  const imageTotal = Object.entries(events).filter(([key]) => key.startsWith("image_") && !["image_in_progress", "image_locked", "image_search_already_completed"].includes(key)).reduce((sum, [, value]) => sum + value, 0);
  return {
    events,
    collected: events.collected ?? 0,
    published: events.published ?? 0,
    runFailures: events.run_failed ?? 0,
    images: { total: imageTotal, photo, editorial, failed: Math.max(0, imageTotal - photo - editorial), photoRate: imageTotal ? Math.round((1000 * photo) / imageTotal) / 10 : null, successRate: imageTotal ? Math.round((1000 * (photo + editorial)) / imageTotal) / 10 : null },
  };
}

/** Les 4 CRON du Worker et leur dernier passage (clé resilience_state « cron:<expression> »). */
export function cronStates(state: Record<string, string>, now = Date.now()) {
  const expected: Record<string, string> = { [RSS]:"Collecte RSS · 5 min", [SELECT]:"Sélection et surveillance · 10 min", [PUBLISH]:"Rédaction et publication · 15 min" };
  return Object.entries(expected).map(([cron, label]) => {
    let last: { at?: string; level?: string; outcome?: string } = {};
    try { last = JSON.parse(state[`cron:${cron}`] ?? "{}"); } catch { /* valeur ancienne */ }
    const ageMin = last.at ? Math.round((now - Date.parse(last.at)) / 60_000) : null;
    const interval = cron === RSS ? 5 : cron === SELECT ? 10 : 15;
    const healthy = ageMin !== null && ageMin >= 0 && ageMin <= interval * 2 + 5 && last.outcome === "ok";
    const next = new Date(now);
    next.setUTCSeconds(0,0);
    do { next.setUTCMinutes(next.getUTCMinutes()+1); } while (next.getUTCMinutes()%interval !== (cron===RSS ? 0 : cron===SELECT ? 2 : 4));
    return { cron, label, next: next.toISOString(), lastRunAt: last.at ?? null, ageMinutes: ageMin, level: last.level ?? null, outcome: last.outcome ?? null, healthy };
  });
}
