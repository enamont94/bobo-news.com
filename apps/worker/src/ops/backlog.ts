import type { D1Database } from "@cloudflare/workers-types";
import { ensureIllustrationSchema } from "../media/illustration/store";

/**
 * Publication d'un lot de brouillons en attente, décidée par la rédaction.
 * Un article à la fois : image, faits, relecture, puis mise en ligne. Rien n'est
 * publié sans passer les contrôles habituels ; seule la limite d'âge des sources
 * et le nombre d'articles par jour changent.
 */
export type BacklogState = {
  id: string; status: "running" | "done" | "stopped"; days: number; since: string; limit: number; budgetUsd: number;
  startDay: string; spentBefore: number; cursor: number; tries: number; processed: number; published: number;
  skipped: Record<string, number>; note: string | null; updatedAt: string;
};
export type BacklogDraft = { id: number; title?: string | null; image_kind?: string | null } & Record<string, unknown>;
export type BacklogDeps = {
  db: D1Database;
  enqueue: (task: { type: string } & Record<string, unknown>) => Promise<unknown>;
  /** Sujet sensible ou doublon : écarté avant toute dépense. */
  guard: (draft: BacklogDraft, state: BacklogState) => Promise<string | null>;
  factHold: (draft: BacklogDraft, state: BacklogState) => Promise<string | null>;
  illustrate: (draft: BacklogDraft, state: BacklogState) => Promise<unknown>;
  validate: (draft: BacklogDraft, state: BacklogState) => Promise<string | null>;
  review: (draft: BacklogDraft) => Promise<"approved" | "rejected" | "unavailable">;
  published: () => void;
};

const KEY = "publication_backlog";
const TASK = "publish_backlog";
const MAX_TRIES = 5;
/** Sans avancée depuis ce délai, le passage horaire relance le lot (panne, budget du jour atteint). */
const STALE_MS = 40 * 60_000;
/** Moteur d'images en pause, et non image refusée. */
const PAUSED = /GEMINI_BUDGET|GEMINI_PAUSED|GEMINI_HTTP_(5\d\d|408|429)|GEMINI_NETWORK|SECOND_REVIEW_UNAVAILABLE/;

export async function readBacklog(db: D1Database): Promise<BacklogState | null> {
  await ensureIllustrationSchema(db);
  const row = await db.prepare("SELECT value FROM image_engine_state WHERE key = ?").bind(KEY).first<{ value: string }>();
  return row ? JSON.parse(row.value) as BacklogState : null;
}
async function save(db: D1Database, state: BacklogState) {
  state.updatedAt = new Date().toISOString();
  await db.prepare("INSERT INTO image_engine_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP").bind(KEY, JSON.stringify(state)).run();
}
async function spentSince(db: D1Database, day: string) {
  return (await db.prepare("SELECT COALESCE(SUM(spent_usd), 0) AS usd FROM image_generation_budget WHERE day >= ?").bind(day).first<{ usd: number }>())?.usd ?? 0;
}

export async function startBacklog(db: D1Database, enqueue: BacklogDeps["enqueue"], input: { days?: unknown; limit?: unknown; budgetUsd?: unknown }): Promise<BacklogState | null> {
  if ((await readBacklog(db))?.status === "running") return null;
  const bounded = (value: unknown, fallback: number, max: number) => { const n = Number(value ?? fallback); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback; };
  const days = bounded(input.days, 7, 7); const startDay = new Date().toISOString().slice(0, 10);
  const state: BacklogState = {
    id: crypto.randomUUID(), status: "running", days, since: new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 19).replace("T", " "),
    limit: Math.floor(bounded(input.limit, 5, 500)) || 1, budgetUsd: bounded(input.budgetUsd, 3, 30), startDay, spentBefore: await spentSince(db, startDay),
    cursor: Number.MAX_SAFE_INTEGER, tries: 0, processed: 0, published: 0, skipped: {}, note: null, updatedAt: "",
  };
  await save(db, state);
  await enqueue({ type: TASK, run: state.id, cursor: state.cursor });
  return state;
}

export async function stopBacklog(db: D1Database) {
  const state = await readBacklog(db);
  if (state?.status !== "running") return false;
  await save(db, { ...state, status: "stopped", note: "Arrêté par la rédaction" });
  return true;
}

/** Passage horaire : relance un lot resté sans avancée. */
export async function resumeBacklog(db: D1Database, enqueue: BacklogDeps["enqueue"], now = Date.now()) {
  const state = await readBacklog(db);
  if (state?.status !== "running" || now - Date.parse(state.updatedAt) < STALE_MS) return false;
  await enqueue({ type: TASK, run: state.id, cursor: state.cursor });
  return true;
}

export async function backlogStep(deps: BacklogDeps, job: { run?: unknown; cursor?: unknown }): Promise<string> {
  const { db } = deps;
  const state = await readBacklog(db);
  // Message d'un autre lot, d'un lot arrêté ou déjà traité.
  if (!state || state.status !== "running" || state.id !== job.run || state.cursor !== job.cursor) return "ignored";
  const finish = async (note: string) => { await save(db, { ...state, status: "done", note }); return "done"; };
  if (state.published >= state.limit) return finish("Nombre d'articles demandé atteint");
  if (await spentSince(db, state.startDay) - state.spentBefore >= state.budgetUsd - 0.1) return finish("Budget du lot atteint");
  const draft = await db.prepare(`SELECT * FROM article_drafts WHERE status = 'draft' AND id < ? AND created_at >= ? AND published_at IS NULL AND length(trim(content)) >= 5000 ORDER BY id DESC LIMIT 1`)
    .bind(state.cursor, state.since).first<BacklogDraft>();
  if (!draft) return finish("Tous les brouillons de la période ont été examinés");

  state.tries++;
  await save(db, state);
  let outcome: string;
  if (state.tries > MAX_TRIES) outcome = "ERROR";
  else {
    try { outcome = await publishOne(deps, draft, state); }
    catch (error) {
      console.error(JSON.stringify({ event: "BACKLOG_ERROR", id: draft.id, reason: String((error as Error)?.message ?? error).slice(0, 200) }));
      outcome = "RETRY";
    }
  }
  // Un arrêt demandé pendant le traitement est respecté.
  const current = await readBacklog(db);
  const stopped = current?.id === state.id && current.status === "stopped";
  if (outcome === "WAIT" || outcome === "RETRY") {
    // « WAIT » : budget, quota ou panne. Le passage horaire reprendra sur le même article.
    if (outcome === "WAIT") { state.tries--; state.note = "En pause : générateur ou contrôle indisponible"; }
    if (stopped) { state.status = "stopped"; state.note = current!.note; }
    await save(db, state);
    return outcome.toLowerCase();
  }
  state.processed++; state.tries = 0; state.cursor = Number(draft.id); state.note = null;
  if (outcome === "PUBLISHED") state.published++;
  else state.skipped[outcome] = (state.skipped[outcome] ?? 0) + 1;
  if (stopped) { state.status = "stopped"; state.note = current!.note; }
  await save(db, state);
  console.log(JSON.stringify({ event: "BACKLOG", id: draft.id, outcome, published: state.published, processed: state.processed }));
  if (!stopped) await deps.enqueue({ type: TASK, run: state.id, cursor: state.cursor });
  return outcome;
}

async function publishOne(deps: BacklogDeps, draft: BacklogDraft, state: BacklogState): Promise<string> {
  const { db } = deps;
  const block = async (reason: string) => {
    await db.prepare("UPDATE article_drafts SET publication_blocked_reason = ? WHERE id = ? AND status <> 'published'").bind(reason, draft.id).run();
    return reason;
  };
  const guarded = await deps.guard(draft, state);
  if (guarded) return block(guarded);
  const facts = await deps.factHold(draft, state);
  if (facts === "FACT_CHECK_PENDING") return "WAIT";
  if (facts) return block(facts);
  await deps.illustrate(draft, state);
  const fresh = await db.prepare("SELECT * FROM article_drafts WHERE id = ?").bind(draft.id).first<BacklogDraft>();
  if (!fresh || fresh.status !== "draft") return "ALREADY_HANDLED";
  // Le lot promet une vraie image : le visuel générique ne suffit pas.
  if (!fresh.image_url || fresh.image_kind === "editorial") return PAUSED.test(String(fresh.image_search_trace ?? "")) ? "WAIT" : block("PHOTO_NO_VALID_IMAGE");
  const invalid = await deps.validate(fresh, state);
  if (invalid === "FACT_CHECK_PENDING") return "WAIT";
  if (invalid) return block(invalid);
  const review = await deps.review(fresh);
  if (review === "unavailable") return "RETRY";
  if (review === "rejected") return "REVIEW_REJECTED";
  const update = await db.prepare("UPDATE article_drafts SET status = 'published', published_at = CURRENT_TIMESTAMP, publication_blocked_reason = NULL WHERE id = ? AND status = 'draft'").bind(draft.id).run();
  if (!update.meta.changes) return "ALREADY_HANDLED";
  deps.published();
  return "PUBLISHED";
}
