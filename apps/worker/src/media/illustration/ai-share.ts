import type { D1Database } from "@cloudflare/workers-types";
import type { IllustrationEnv } from "./config";

/** Début du jour civil à Paris, au format SQLite UTC. */
export function parisDayStart(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(now).map((part) => [part.type, Number(part.value)]));
  return new Date(now.getTime() - ((parts.hour * 60 + parts.minute) * 60 + parts.second) * 1000).toISOString().replace("T", " ").slice(0, 19);
}

/** Images du jour : articles publiés aujourd'hui, et anciens articles dont l'image a été remplacée aujourd'hui. */
export async function imagesToday(db: D1Database, now = new Date()): Promise<{ ai: number; real: number }> {
  const start = parisDayStart(now);
  const row = await db.prepare(`SELECT COALESCE(SUM(image_kind = 'generated'), 0) AS ai, COALESCE(SUM(COALESCE(image_kind, '') != 'generated'), 0) AS real FROM article_drafts
    WHERE COALESCE(image_url, '') != '' AND COALESCE(image_kind, '') NOT IN ('editorial', 'fallback', 'placeholder') AND (
      (status = 'published' AND datetime(published_at) >= ?1)
      OR id IN (SELECT article_id FROM image_audits WHERE action = 'replaced' AND datetime(repaired_at) >= ?1)
      OR id IN (SELECT CAST(substr(article_key, 7) AS INTEGER) FROM image_generations WHERE status = 'accepted' AND article_key LIKE 'draft:%' AND datetime(created_at) >= ?1))`).bind(start).first<{ ai: number; real: number }>();
  return { ai: Number(row?.ai ?? 0), real: Number(row?.real ?? 0) };
}

/** Part maximale d'images IA (0,2 = 20 %). Réglage absent ou illisible : pas de limite. */
export function aiShare(env: Pick<IllustrationEnv, "AI_IMAGE_DAILY_SHARE">): number {
  const value = Number(env.AI_IMAGE_DAILY_SHARE);
  return env.AI_IMAGE_DAILY_SHARE && Number.isFinite(value) && value >= 0 && value <= 1 ? value : 1;
}

/** Nombre maximal d'images IA par jour ; absent ou illisible : `null`. */
export function aiDailyMax(env: Pick<IllustrationEnv, "AI_IMAGE_DAILY_MAX">): number | null {
  const value = Number(env.AI_IMAGE_DAILY_MAX);
  return env.AI_IMAGE_DAILY_MAX && Number.isInteger(value) && value >= 0 ? value : null;
}

/** Une image IA de plus dépasserait-elle la part du jour ? À 20 %, il faut quatre vraies photos par image IA. */
export async function aiShareReached(env: Pick<IllustrationEnv, "DB" | "AI_IMAGE_DAILY_SHARE" | "AI_IMAGE_DAILY_MAX">, now = new Date()): Promise<boolean> {
  const max = aiDailyMax(env);
  if (max !== null) return (await imagesToday(env.DB, now)).ai >= max;
  const share = aiShare(env);
  if (share >= 1) return false;
  const { ai, real } = await imagesToday(env.DB, now);
  return ai + 1 > share * (ai + 1 + real) + 1e-9;
}
