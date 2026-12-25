import test from "node:test";
import assert from "node:assert/strict";
import { backlogStep, readBacklog, resumeBacklog, startBacklog, stopBacklog, type BacklogDeps } from "../src/ops/backlog";
import { resetIllustrationSchemaForTests } from "../src/media/illustration/store";
import { addArticle, memoryD1 } from "./helpers-illustration";

const recent = () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 19).replace("T", " ");
function setup(ids: number[], over: Partial<BacklogDeps> = {}) {
  resetIllustrationSchemaForTests();
  const { sqlite, db } = memoryD1(); const queue: any[] = []; const paid: number[] = [];
  for (const id of ids) addArticle(sqlite, id, { created_at: recent() });
  const deps: BacklogDeps = {
    db, enqueue: async (task) => { queue.push(task); }, guard: async () => null, factHold: async () => null,
    illustrate: async (draft) => { paid.push(draft.id); sqlite.prepare("UPDATE article_drafts SET image_url = 'u', image_kind = 'generated' WHERE id = ?").run(draft.id); },
    validate: async () => null, review: async () => "approved", published: () => undefined, ...over,
  };
  const drain = async (max = 50) => { const out = []; while (queue.length && max--) out.push(await backlogStep(deps, queue.shift())); return out; };
  return { sqlite, db, deps, queue, paid, drain, live: () => (sqlite.prepare("SELECT id FROM article_drafts WHERE status = 'published' ORDER BY id").all() as any[]).map((row) => row.id) };
}

test("lot : du plus récent au plus ancien, jusqu'au nombre demandé, un seul lot à la fois", async () => {
  const t = setup([1, 2, 3, 4]);
  addArticle(t.sqlite, 5, { created_at: "2020-01-01 00:00:00" });
  addArticle(t.sqlite, 6, { created_at: recent(), status: "review_rejected" });
  assert.ok(await startBacklog(t.db, t.deps.enqueue, { days: 7, limit: 2, budgetUsd: 5 }));
  assert.equal(await startBacklog(t.db, t.deps.enqueue, {}), null);
  await t.drain();
  assert.deepEqual(t.live(), [3, 4]);
  await startBacklog(t.db, t.deps.enqueue, { days: 7, limit: 100, budgetUsd: 5 }); await t.drain();
  assert.deepEqual(t.live(), [1, 2, 3, 4], "ni les anciens, ni les refusés");
  assert.equal((await readBacklog(t.db))?.status, "done");
});

test("lot : doublon, sujet sensible, fait non confirmé, image ou relecture refusée ne sont jamais publiés", async () => {
  const t = setup([1, 2, 3, 4, 5], {
    guard: async (draft) => draft.id === 5 ? "DUPLICATE_RECENT" : null,
    factHold: async (draft) => draft.id === 4 ? "FACT_CHECK_REQUIRED" : null,
    review: async (draft) => draft.id === 2 ? "rejected" : "approved",
  });
  const illustrate = t.deps.illustrate;
  t.deps.illustrate = async (draft, state) => { await illustrate(draft, state); if (draft.id === 3) t.sqlite.exec("UPDATE article_drafts SET image_kind = 'editorial', image_search_trace = 'essai 3: VETO' WHERE id = 3"); };
  await startBacklog(t.db, t.deps.enqueue, { limit: 100 }); await t.drain();
  assert.deepEqual(t.live(), [1]);
  assert.deepEqual(t.paid, [3, 2, 1], "aucune dépense pour un article écarté d'avance");
  assert.deepEqual((await readBacklog(t.db))?.skipped, { DUPLICATE_RECENT: 1, FACT_CHECK_REQUIRED: 1, PHOTO_NO_VALID_IMAGE: 1, REVIEW_REJECTED: 1 });
});

test("lot : une panne met en pause, le passage horaire reprend au même article", async () => {
  let down = true;
  const t = setup([1, 2], { factHold: async () => down ? "FACT_CHECK_PENDING" : null });
  await startBacklog(t.db, t.deps.enqueue, { limit: 100 });
  assert.deepEqual(await t.drain(), ["wait"]);
  assert.equal(await resumeBacklog(t.db, t.deps.enqueue), false, "pas de relance immédiate");
  const later = Date.now() + 3_600_000;
  for (let i = 0; i < 8; i++) { assert.equal(await resumeBacklog(t.db, t.deps.enqueue, later), true); await t.drain(); }
  down = false; await resumeBacklog(t.db, t.deps.enqueue, later); await t.drain();
  assert.deepEqual(t.live(), [1, 2]);
});

test("lot : un article en erreur est écarté après cinq essais, un message répété est ignoré", async () => {
  const t = setup([1, 2], { validate: async (draft) => { if (draft.id === 2) throw new Error("boum"); return null; } });
  await startBacklog(t.db, t.deps.enqueue, { limit: 100 }); const first = { ...t.queue[0] };
  for (let i = 0; i < 6; i++) { await t.drain(); await resumeBacklog(t.db, t.deps.enqueue, Date.now() + 3_600_000); }
  await t.drain();
  assert.deepEqual(t.live(), [1]);
  assert.equal(await backlogStep(t.deps, first), "ignored");
});

test("lot : arrêt et budget respectés", async () => {
  const t = setup([1, 2, 3]);
  const review = t.deps.review; t.deps.review = async (draft) => { await stopBacklog(t.db); return review(draft); };
  await startBacklog(t.db, t.deps.enqueue, { limit: 100 }); await t.drain();
  assert.deepEqual(t.live(), [3]); assert.equal((await readBacklog(t.db))?.status, "stopped");
  t.deps.review = async () => { t.sqlite.exec("INSERT INTO image_generation_budget (day, spent_usd) VALUES (date('now'), 4)"); return "approved"; };
  await startBacklog(t.db, t.deps.enqueue, { limit: 100, budgetUsd: 4 }); await t.drain();
  assert.deepEqual(t.live(), [2, 3]); assert.match((await readBacklog(t.db))?.note ?? "", /Budget/);
});
