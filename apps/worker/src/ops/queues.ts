import type { D1Database, Queue } from "@cloudflare/workers-types";

/**
 * Files Cloudflare Queues du journal, une par étape. Chaque tâche est routée selon son
 * type ; si la liaison d'une file manque (déploiement de repli), l'ancienne file
 * bobonews-news-queue reçoit la tâche : rien n'est perdu.
 *
 * Toutes les files partagent la file morte news-dead-letter (configurée dans
 * wrangler.toml) : un message épuisant ses essais y est déplacé par Cloudflare, puis
 * persisté dans D1 (editorial_dlq) pour reprise depuis Mission Control.
 */
export const QUEUE_NAMES = {
  ingestion: "news-ingestion",
  generation: "news-generation",
  validation: "news-validation",
  publication: "news-publication",
  media: "news-media",
  social: "news-social",
  deadLetter: "news-dead-letter",
} as const;

export type Lane = keyof typeof QUEUE_NAMES;

export type QueueEnv = {
  NEWS_QUEUE: Queue;
  Q_INGESTION?: Queue;
  Q_GENERATION?: Queue;
  Q_VALIDATION?: Queue;
  Q_PUBLICATION?: Queue;
  Q_MEDIA?: Queue;
  Q_SOCIAL?: Queue;
  Q_DEAD_LETTER?: Queue;
};

const LANES: Record<string, Lane> = {
  ingest_rss: "ingestion",
  cluster_raw_items: "ingestion",
  editorial_collect: "ingestion",
  draft: "generation",
  editorial_write: "generation",
  salvage_draft: "generation",
  llm_probe: "generation",
  editorial_retry: "validation",
  editorial_publish: "publication",
  editorial_all: "publication",
  editorial_sync: "publication",
  photo_branding: "media",
  photo_retrofit: "media",
  image_backfill: "media",
  illustration_sweep: "media",
  illustration_repair: "media",
  publish_backlog: "media",
  social_notify: "social",
};

export function laneFor(type: string | undefined): Lane {
  return LANES[type ?? ""] ?? "publication";
}

export function laneOfQueue(name: string): Lane | "legacy" {
  const entry = Object.entries(QUEUE_NAMES).find(([, queue]) => queue === name);
  return entry ? entry[0] as Lane : "legacy";
}

function bindingFor(env: QueueEnv, lane: Lane): Queue | undefined {
  return ({
    ingestion: env.Q_INGESTION, generation: env.Q_GENERATION, validation: env.Q_VALIDATION,
    publication: env.Q_PUBLICATION, media: env.Q_MEDIA, social: env.Q_SOCIAL, deadLetter: env.Q_DEAD_LETTER,
  } as Record<Lane, Queue | undefined>)[lane];
}

/** Envoie une tâche dans la file de son étape (repli : ancienne file unique). */
export async function enqueue(env: QueueEnv, job: { type?: string } & Record<string, unknown>) {
  const queue = bindingFor(env, laneFor(job.type)) ?? env.NEWS_QUEUE;
  await queue.send(job);
}

export async function enqueueBatch(env: QueueEnv, jobs: Array<{ type?: string } & Record<string, unknown>>) {
  const groups = new Map<Queue, typeof jobs>();
  for (const job of jobs) {
    const queue = bindingFor(env, laneFor(job.type)) ?? env.NEWS_QUEUE;
    groups.set(queue, [...(groups.get(queue) ?? []), job]);
  }
  for (const [queue, group] of groups) {
    for (let index = 0; index < group.length; index += 100) await queue.sendBatch(group.slice(index, index + 100).map((body) => ({ body })));
  }
}

/** Files configurées (Mission Control). */
export function configuredLanes(env: QueueEnv) {
  return (Object.keys(QUEUE_NAMES) as Lane[]).map((lane) => ({ lane, queue: QUEUE_NAMES[lane], bound: Boolean(bindingFor(env, lane)) }));
}

let schemaReady: Promise<void> | null = null;
async function ensureSchema(db: D1Database) {
  schemaReady ??= db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS queue_processed (id TEXT PRIMARY KEY, lane TEXT, type TEXT, processed_at INTEGER NOT NULL)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_queue_processed_at ON queue_processed(processed_at)"),
    db.prepare("CREATE TABLE IF NOT EXISTS editorial_dlq (id TEXT PRIMARY KEY, payload TEXT NOT NULL, failed_at TEXT DEFAULT CURRENT_TIMESTAMP)"),
  ]).then(() => undefined).catch((error) => { schemaReady = null; throw error; });
  await schemaReady;
}

/**
 * Idempotence : un message déjà traité (livraison « au moins une fois », redélivrance
 * après interruption) est reconnu par son identifiant et ignoré.
 */
export async function alreadyProcessed(db: D1Database, id: string) {
  try {
    await ensureSchema(db);
    return Boolean(await db.prepare("SELECT 1 FROM queue_processed WHERE id = ?").bind(id).first());
  } catch { return false; }
}

export async function markProcessed(db: D1Database, id: string, lane: string, type: string | undefined, now = Date.now()) {
  try {
    await ensureSchema(db);
    await db.prepare("INSERT OR IGNORE INTO queue_processed (id, lane, type, processed_at) VALUES (?, ?, ?, ?)").bind(id, lane, type ?? null, now).run();
    // Journal borné à 3 jours (un message n'est jamais redélivré au-delà).
    if (Math.random() < 0.05) await db.prepare("DELETE FROM queue_processed WHERE processed_at < ?").bind(now - 3 * 86_400_000).run();
  } catch { /* le traitement reste valide même sans trace */ }
}

/** File morte : persistance D1 pour reprise manuelle ou automatique. */
export async function persistDeadLetter(db: D1Database, id: string, payload: unknown) {
  await ensureSchema(db);
  await db.prepare("INSERT OR IGNORE INTO editorial_dlq (id, payload) VALUES (?, ?)").bind(id, JSON.stringify(payload)).run();
}
