import type { D1Database } from "@cloudflare/workers-types";
import { ensureIllustrationSchema } from "../media/illustration/store";

/**
 * Publication d'un lot de brouillons en attente, décidée par la rédaction.
 * Un article à la fois, contrôles gratuits d'abord, image en dernier. Rien n'est
 * publié sans passer les contrôles habituels ; seuls changent la limite d'âge des
 * sources et le nombre d'articles par jour.
 *
 * Chaque étape prend un bail : un message répété, une relance horaire ou un ancien
 * lot arrêté ne peuvent ni publier ni écraser l'état du lot en cours.
 */
export type BacklogState = {
  id: string; status: "running" | "done" | "stopped"; days: number; since: string; limit: number; budgetUsd: number;
  startDay: string; spentBefore: number; cursor: number; processed: number; published: number; skipped: Record<string, number>;
  /** Numéro d'étape attendu ; bail de l'étape en cours. */
  seq: number; lease: string | null; leaseUntil: number;
  /** Incidents techniques et pauses depuis la dernière preuve que les services répondent. */
  failures: number; pauses: number;
  /** Articles à reprendre en fin de lot (incident, exécution interrompue), et essais de chacun. */
  deferred: number[]; attempts: Record<string, number>;
  note: string | null; updatedAt: string;
};
export type BacklogDraft = { id: number; title?: string | null; image_kind?: string | null } & Record<string, unknown>;
export type BacklogDeps = {
  db: D1Database;
  enqueue: (task: { type: string } & Record<string, unknown>) => Promise<unknown>;
  enabled: () => boolean;
  /** Gratuit : sujet sensible, doublon, rubrique, source absente ou trop ancienne. */
  guard: (draft: BacklogDraft, state: BacklogState) => Promise<string | null>;
  /** Faits, sujet sensible repéré à la lecture, même événement déjà publié. */
  facts: (draft: BacklogDraft, state: BacklogState) => Promise<string | null>;
  review: (draft: BacklogDraft) => Promise<"approved" | "rejected" | "unavailable">;
  illustrate: (draft: BacklogDraft, state: BacklogState) => Promise<{ status?: string }>;
  /** Part d'images IA du jour atteinte : le brouillon est laissé de côté, sans compter une panne. */
  aiShareReached?: () => Promise<boolean>;
  validate: (draft: BacklogDraft, state: BacklogState) => Promise<string | null>;
  published: () => void;
};

const KEY = "publication_backlog";
const TASK = "publish_backlog";
/** Plus long qu'une exécution de file (15 min), plus court que la relance. */
const LEASE_MS = 16 * 60_000;
const STALE_MS = 40 * 60_000;
/** Incidents d'affilée avant pause : une panne générale ne consomme pas le lot. */
const MAX_FAILURES = 3;
const MAX_PAUSES = 12;
/** Essais par article avant de le laisser en brouillon : un article défectueux ne bloque pas les suivants. */
const MAX_TRIES = 3;
/** Indisponibilité ou réponse illisible : l'article n'est pas en cause. */
export const TECHNICAL = "TECHNICAL";

export async function readBacklog(db: D1Database): Promise<BacklogState | null> {
  await ensureIllustrationSchema(db);
  const row = await db.prepare("SELECT value FROM image_engine_state WHERE key = ?").bind(KEY).first<{ value: string }>();
  return row ? JSON.parse(row.value) as BacklogState : null;
}
/** Dépense du lot seul : celle des autres articles n'y entre pas. */
async function spentSince(db: D1Database, day: string) {
  return (await db.prepare("SELECT COALESCE(SUM(batch_usd), 0) AS usd FROM image_generation_budget WHERE day >= ?").bind(day).first<{ usd: number }>())?.usd ?? 0;
}
const message = (state: BacklogState) => ({ type: TASK, run: state.id, seq: state.seq });

export async function startBacklog(db: D1Database, enqueue: BacklogDeps["enqueue"], input: { days?: unknown; limit?: unknown; budgetUsd?: unknown }): Promise<BacklogState | null> {
  await ensureIllustrationSchema(db);
  const bounded = (value: unknown, fallback: number, max: number) => { const n = Number(value ?? fallback); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback; };
  const days = bounded(input.days, 7, 7); const startDay = new Date().toISOString().slice(0, 10);
  const state: BacklogState = {
    id: crypto.randomUUID(), status: "running", days, since: new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 19).replace("T", " "),
    limit: Math.floor(bounded(input.limit, 5, 500)) || 1, budgetUsd: bounded(input.budgetUsd, 1, 10), startDay, spentBefore: await spentSince(db, startDay),
    cursor: Number.MAX_SAFE_INTEGER, processed: 0, published: 0, skipped: {}, seq: 0, lease: null, leaseUntil: 0,
    failures: 0, pauses: 0, deferred: [], attempts: {}, note: null, updatedAt: new Date().toISOString(),
  };
  const created = await db.prepare(`INSERT INTO image_engine_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
    WHERE json_extract(image_engine_state.value, '$.status') <> 'running'`).bind(KEY, JSON.stringify(state)).run();
  if (!created.meta.changes) return null;
  await enqueue(message(state));
  return state;
}

export async function stopBacklog(db: D1Database) {
  await ensureIllustrationSchema(db);
  const result = await db.prepare("UPDATE image_engine_state SET value = json_set(value, '$.status', 'stopped', '$.note', 'Arrêté par la rédaction') WHERE key = ? AND json_extract(value, '$.status') = 'running'").bind(KEY).run();
  return Boolean(result.meta.changes);
}

/** Passage horaire : relance un lot resté sans avancée. */
export async function resumeBacklog(db: D1Database, enqueue: BacklogDeps["enqueue"], now = Date.now()) {
  const state = await readBacklog(db);
  if (state?.status !== "running" || now - Date.parse(state.updatedAt) < STALE_MS) return false;
  await enqueue(message(state));
  return true;
}

/** Enregistre l'étape si elle détient encore le bail. `false` : lot arrêté ou remplacé. */
async function release(db: D1Database, state: BacklogState, lease: string) {
  const write = (value: BacklogState, status: string) => db.prepare("UPDATE image_engine_state SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ? AND json_extract(value, '$.lease') = ? AND json_extract(value, '$.status') = ?")
    .bind(JSON.stringify({ ...value, lease: null, leaseUntil: 0, updatedAt: new Date().toISOString() }), KEY, lease, status).run();
  if ((await write(state, "running")).meta.changes) return true;
  await write({ ...state, status: "stopped", note: "Arrêté par la rédaction" }, "stopped"); // garde les compteurs
  return false;
}

export async function backlogStep(deps: BacklogDeps, job: { run?: unknown; seq?: unknown }, now = Date.now()): Promise<string> {
  const { db } = deps;
  const state = await readBacklog(db);
  // Message d'un autre lot, d'un lot arrêté ou d'une étape déjà prise.
  if (!state || state.status !== "running" || state.id !== job.run || state.seq !== job.seq || state.leaseUntil > now) return "ignored";
  const lease = crypto.randomUUID();
  const expected = state.seq;
  Object.assign(state, { lease, leaseUntil: now + LEASE_MS, seq: expected + 1, updatedAt: new Date(now).toISOString() });
  const taken = await db.prepare("UPDATE image_engine_state SET value = ? WHERE key = ? AND json_extract(value, '$.id') = ? AND json_extract(value, '$.status') = 'running' AND json_extract(value, '$.seq') = ?")
    .bind(JSON.stringify(state), KEY, state.id, expected).run();
  if (!taken.meta.changes) return "ignored";

  const finish = async (note: string, status: "done" | "stopped" = "done") => { await release(db, { ...state, status, note }, lease); return status; };
  if (!deps.enabled()) return finish("Générateur désactivé", "stopped");
  // Compté en base : une exécution tuée juste après une publication n'est pas oubliée.
  state.published = Number((await db.prepare("SELECT COUNT(*) AS n FROM article_drafts WHERE publication_batch = ?").bind(state.id).first<{ n: number }>())?.n ?? 0);
  if (state.published >= state.limit) return finish("Nombre d'articles demandé atteint");
  const remaining = state.budgetUsd - (await spentSince(db, state.startDay) - state.spentBefore);
  if (remaining < 0.1) return finish("Budget du lot atteint");
  const draft = await db.prepare(`SELECT * FROM article_drafts WHERE status = 'draft' AND id < ? AND created_at >= ? AND published_at IS NULL AND length(trim(content)) >= 5000 ORDER BY id DESC LIMIT 1`)
    .bind(state.cursor, state.since).first<BacklogDraft>() ?? await nextDeferred(db, state);
  if (!draft) return finish("Tous les brouillons de la période ont été examinés");

  // Enregistré avant l'essai : une exécution tuée reste comptée, et l'article sera repris en fin de lot.
  const id = Number(draft.id);
  state.cursor = Math.min(state.cursor, id);
  state.deferred = [...state.deferred.filter((other) => other !== id), id];
  state.attempts[id] = (state.attempts[id] ?? 0) + 1;
  const noted = await db.prepare("UPDATE image_engine_state SET value = json_set(?, '$.status', json_extract(value, '$.status')) WHERE key = ? AND json_extract(value, '$.lease') = ?").bind(JSON.stringify(state), KEY, lease).run();
  if (!noted.meta.changes) return "stopped";

  let outcome: string;
  try { outcome = state.attempts[id] > MAX_TRIES ? "ERROR" : await publishOne(deps, draft, state, lease); }
  catch (error) {
    console.error(JSON.stringify({ event: "BACKLOG_ERROR", id: draft.id, reason: String((error as Error)?.message ?? error).slice(0, 200) }));
    outcome = TECHNICAL;
  }
  console.log(JSON.stringify({ event: "BACKLOG", id: draft.id, outcome, published: state.published, processed: state.processed }));
  if (outcome === "STOPPED") { await release(db, state, lease); return "stopped"; }

  if (outcome === TECHNICAL && state.attempts[id] < MAX_TRIES || outcome === TECHNICAL && state.failures + 1 >= MAX_FAILURES) {
    state.note = null;
    if (++state.failures < MAX_FAILURES) {
      if (await release(db, state, lease)) await deps.enqueue(message(state));
      return "deferred";
    }
    state.failures = 0;
    if (++state.pauses >= MAX_PAUSES) return finish("Générateur ou relecteur indisponible trop longtemps", "stopped");
    state.note = "En pause : générateur ou relecteur indisponible, reprise automatique";
    await release(db, state, lease);
    return "paused";
  }
  if (outcome === TECHNICAL) { outcome = "ERROR"; state.failures++; }
  // Seule une image jugée prouve que toute la chaîne répond ; un refus gratuit ne prouve rien.
  else if (outcome === "PUBLISHED" || outcome === "PHOTO_NO_VALID_IMAGE") { state.failures = 0; state.pauses = 0; }
  state.deferred = state.deferred.filter((other) => other !== id);
  state.processed++; state.note = null;
  if (outcome === "PUBLISHED") state.published++;
  else state.skipped[outcome] = (state.skipped[outcome] ?? 0) + 1;
  if (await release(db, state, lease)) await deps.enqueue(message(state));
  return outcome;
}

/** Premier article mis de côté encore en brouillon. */
async function nextDeferred(db: D1Database, state: BacklogState) {
  while (state.deferred.length) {
    const draft = await db.prepare("SELECT * FROM article_drafts WHERE id = ? AND status = 'draft'").bind(state.deferred[0]).first<BacklogDraft>();
    if (draft) return draft;
    state.deferred.shift();
  }
  return null;
}

async function publishOne(deps: BacklogDeps, draft: BacklogDraft, state: BacklogState, lease: string): Promise<string> {
  const { db } = deps;
  const block = async (reason: string) => {
    if (reason !== TECHNICAL) await db.prepare("UPDATE article_drafts SET publication_blocked_reason = ? WHERE id = ? AND status <> 'published'").bind(reason, draft.id).run();
    return reason;
  };
  const refused = await deps.guard(draft, state) ?? await deps.facts(draft, state);
  if (refused) return block(refused);
  const review = await deps.review(draft);
  if (review === "unavailable") return TECHNICAL;
  if (review === "rejected") return "REVIEW_REJECTED";

  const image = await deps.illustrate(draft, state);
  const fresh = await db.prepare("SELECT * FROM article_drafts WHERE id = ?").bind(draft.id).first<BacklogDraft>();
  if (!fresh || fresh.status !== "draft") return "ALREADY_HANDLED";
  // « kept » : image déjà en place, revalidée par le moteur ; ses droits sont recontrôlés plus bas.
  const settled = ["generated", "external", "locked"].includes(String(image.status)) || image.status === "kept" && Boolean(fresh.image_url) && fresh.image_kind !== "editorial";
  if (!settled) {
    if (image.status !== "fact-check-required" && await deps.aiShareReached?.()) return "AI_SHARE_REACHED";
    // Photo libre vérifiée : seulement après trois illustrations refusées, jamais à cause d'une panne.
    if (!(await illustrationRefused(db, draft.id))) return TECHNICAL;
    if (!fresh.image_url || fresh.image_kind === "editorial") return block("PHOTO_NO_VALID_IMAGE");
  }
  const invalid = await deps.validate(fresh, state);
  if (invalid) return block(invalid);
  // Un arrêt demandé entre-temps vaut aussi pour cet article.
  const update = await db.prepare(`UPDATE article_drafts SET status = 'published', published_at = CURRENT_TIMESTAMP, publication_blocked_reason = NULL, publication_batch = ?
    WHERE id = ? AND status = 'draft' AND EXISTS (SELECT 1 FROM image_engine_state WHERE key = ? AND json_extract(value, '$.lease') = ? AND json_extract(value, '$.status') = 'running')`)
    .bind(state.id, draft.id, KEY, lease).run();
  if (!update.meta.changes) return "STOPPED";
  deps.published();
  return "PUBLISHED";
}

async function illustrationRefused(db: D1Database, id: number) {
  const row = await db.prepare(`SELECT COUNT(*) AS n, SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected FROM image_generations
    WHERE article_key = ? AND input_hash = (SELECT input_hash FROM image_generations WHERE article_key = ? ORDER BY created_at DESC, rowid DESC LIMIT 1)`)
    .bind(`draft:${id}`, `draft:${id}`).first<{ n: number; rejected: number | null }>();
  return Number(row?.n ?? 0) >= 3 && row?.n === row?.rejected;
}
