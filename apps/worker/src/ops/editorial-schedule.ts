export const RSS = "*/5 * * * *";
export const SELECT = "2-59/10 * * * *";
export const PUBLISH = "4-59/15 * * * *";
export const quotas: Record<string, number> = {
  France: 3, International: 3, Politique: 2, Économie: 2, Tech: 2, Science: 2, Sport: 2, Culture: 2,
};

export function rankCategories(counts: Record<string, { publishedValid: number }>, now = Date.now()) {
  const keys = Object.keys(quotas);
  const pivot = Math.floor(now / 900000) % keys.length;
  const rotated = keys.slice(pivot).concat(keys.slice(0, pivot));
  const deficit = (key: string) => quotas[key] - (counts[key]?.publishedValid ?? 0);
  return rotated.sort((a,b) => deficit(b) - deficit(a));
}

export function recent(value?: string | null, now = Date.now()) {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) && time <= now && time >= now - 86400000;
}

export function retryDelay(attempt: number) {
  return Math.min(3600, 60 * 2 ** Math.max(0, attempt - 1));
}

export function positiveLimit(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}

// Une acquisition atomique par phase. Un ancien détenteur ne peut libérer le bail suivant.
export async function withLease(db: D1Database, phase: string, work: () => Promise<void>) {
  await db.prepare("CREATE TABLE IF NOT EXISTS editorial_leases (phase TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL)").run();
  const owner = crypto.randomUUID();
  const lock = await db.prepare(`INSERT INTO editorial_leases VALUES (?, ?, unixepoch()+960)
    ON CONFLICT(phase) DO UPDATE SET owner=excluded.owner, expires=excluded.expires
    WHERE editorial_leases.expires <= unixepoch()`).bind(phase, owner).run();
  if (!lock.meta.changes) return false;
  try { await work(); return true; }
  finally { await db.prepare("DELETE FROM editorial_leases WHERE phase=? AND owner=?").bind(phase, owner).run(); }
}
