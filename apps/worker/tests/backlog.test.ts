import test from "node:test";
import assert from "node:assert/strict";
import { backlogStep, readBacklog, resumeBacklog, startBacklog, stopBacklog, type BacklogDeps } from "../src/ops/backlog";
import { isDelicate } from "../src/ops/same-story";
import { reserveSpend, resetIllustrationSchemaForTests } from "../src/media/illustration/store";
import { addArticle, memoryD1 } from "./helpers-illustration";

const recent = () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 19).replace("T", " ");
const HOUR = 3_600_000;
function setup(ids: number[], over: Partial<BacklogDeps> = {}) {
  resetIllustrationSchemaForTests();
  const { sqlite, db } = memoryD1(); const queue: any[] = []; const paid: number[] = [];
  for (const id of ids) addArticle(sqlite, id, { created_at: recent() });
  const deps: BacklogDeps = {
    db, enqueue: async (task) => { queue.push(task); }, enabled: () => true, guard: async () => null, facts: async () => null,
    illustrate: async (draft) => { paid.push(draft.id); sqlite.prepare("UPDATE article_drafts SET image_url = 'u', image_kind = 'generated' WHERE id = ?").run(draft.id); return { status: "generated" }; },
    validate: async () => null, review: async () => "approved", published: () => undefined, ...over,
  };
  const drain = async (max = 50) => { const out = []; while (queue.length && max--) out.push(await backlogStep(deps, queue.shift())); return out; };
  const refuse = (id: number) => { for (let n = 1; n <= 3; n++) sqlite.prepare("INSERT INTO image_generations (id, article_key, input_hash, attempt, status, prompt) VALUES (?, ?, 'h', ?, 'rejected', 'p')").run(`${id}-${n}`, `draft:${id}`, n); };
  return { sqlite, db, deps, queue, paid, drain, refuse, live: () => (sqlite.prepare("SELECT id FROM article_drafts WHERE status = 'published' ORDER BY id").all() as any[]).map((row) => row.id) };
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

test("lot : tout refus laisse le brouillon hors ligne, et l'image n'est payée qu'après les autres contrôles", async () => {
  const t = setup([1, 2, 3, 4, 5], {
    guard: async (draft) => draft.id === 5 ? "SENSITIVE_REQUIRES_HUMAN" : null,
    facts: async (draft) => draft.id === 4 ? "FACT_CHECK_REQUIRED" : null,
    review: async (draft) => draft.id === 2 ? "rejected" : "approved",
  });
  const illustrate = t.deps.illustrate;
  t.deps.illustrate = async (draft, state) => { if (draft.id !== 3) return illustrate(draft, state); t.paid.push(3); t.refuse(3); t.sqlite.exec("UPDATE article_drafts SET image_url = 'g', image_kind = 'editorial' WHERE id = 3"); return { status: "editorial" }; };
  await startBacklog(t.db, t.deps.enqueue, { limit: 100 }); await t.drain();
  assert.deepEqual(t.live(), [1]);
  assert.deepEqual(t.paid, [3, 1]);
  assert.deepEqual((await readBacklog(t.db))?.skipped, { SENSITIVE_REQUIRES_HUMAN: 1, FACT_CHECK_REQUIRED: 1, PHOTO_NO_VALID_IMAGE: 1, REVIEW_REJECTED: 1 });
});

test("lot : panne générale (image, contrôle ou relecteur) : pause après trois incidents, aucun article perdu", async () => {
  for (const broken of ["illustrate", "review", "facts", "validate"] as const) {
    const t = setup([1, 2, 3, 4, 5]); const healthy = t.deps[broken]; let calls = 0;
    (t.deps as any)[broken] = async () => { calls++; if (broken === "illustrate") return { status: "editorial" }; if (broken === "review") return "unavailable"; if (broken === "facts") return "TECHNICAL"; throw new Error("boum"); };
    await startBacklog(t.db, t.deps.enqueue, { limit: 100 });
    assert.equal((await t.drain()).at(-1), "paused", broken);
    assert.equal(calls, 3);
    assert.equal(await resumeBacklog(t.db, t.deps.enqueue), false, "pas de relance immédiate");
    assert.equal(await resumeBacklog(t.db, t.deps.enqueue, Date.now() + HOUR), true);
    assert.equal((await t.drain()).at(-1), "paused");
    (t.deps as any)[broken] = healthy;
    await resumeBacklog(t.db, t.deps.enqueue, Date.now() + HOUR); await t.drain();
    assert.deepEqual(t.live(), [1, 2, 3, 4, 5], broken);
    const state = await readBacklog(t.db);
    assert.deepEqual([state?.processed, state?.published, state?.skipped], [5, 5, {}]);
  }
  const t = setup(Array.from({ length: 40 }, (_, i) => i + 1), { review: async () => "unavailable" });
  await startBacklog(t.db, t.deps.enqueue, { limit: 100 });
  for (let i = 0; i < 20; i++) { await t.drain(); await resumeBacklog(t.db, t.deps.enqueue, Date.now() + HOUR); }
  assert.equal((await readBacklog(t.db))?.status, "stopped", "une panne sans fin arrête le lot");
  assert.deepEqual([(await readBacklog(t.db))?.skipped, t.paid], [{}, []], "ni article perdu, ni image payée");
});

test("lot : un incident isolé n'arrête pas les autres articles", async () => {
  // Trois articles voisins toujours en échec : écartés après trois essais, les autres passent.
  const t = setup([1, 2, 3, 4, 5, 6], { validate: async (draft) => { if ([3, 4, 5].includes(draft.id)) throw new Error("boum"); return null; } });
  await startBacklog(t.db, t.deps.enqueue, { limit: 100 });
  for (let i = 0; i < 8; i++) { await t.drain(); await resumeBacklog(t.db, t.deps.enqueue, Date.now() + HOUR); }
  assert.deepEqual(t.live(), [1, 2, 6]);
  const state = await readBacklog(t.db);
  assert.deepEqual([state?.status, state?.skipped, state?.processed], ["done", { ERROR: 3 }, 6]);
  // Exécution tuée à chaque fois sur le même article : repris trois fois au plus.
  const k = setup([1, 2]); let kills = 0; const review = k.deps.review;
  k.deps.review = async (draft) => { if (draft.id === 2) { kills++; await new Promise(() => undefined); } return review(draft); };
  await startBacklog(k.db, k.deps.enqueue, { limit: 100 });
  for (let hour = 0; hour < 10; hour++) {
    const at = Date.now() + hour * HOUR; let busy = true;
    while (k.queue.length && busy) busy = await Promise.race([backlogStep(k.deps, k.queue.shift(), at).then(() => true), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 30))]);
    await resumeBacklog(k.db, k.deps.enqueue, at + HOUR);
  }
  assert.equal(kills, 3); assert.deepEqual(k.live(), [1]); assert.equal((await readBacklog(k.db))?.status, "done");
});

test("lot : une panne mêlée de refus gratuits met aussi en pause", async () => {
  const t = setup([1, 2, 3, 4, 5, 6, 7, 8, 9], { guard: async (draft) => draft.id % 2 ? "SENSITIVE_REQUIRES_HUMAN" : null, illustrate: async () => ({ status: "editorial" }) });
  await startBacklog(t.db, t.deps.enqueue, { limit: 100 });
  assert.equal((await t.drain()).at(-1), "paused");
  assert.equal((await readBacklog(t.db))?.skipped.ERROR, undefined);
});

test("lot : une image déjà en place et revalidée suffit, pas un visuel générique", async () => {
  const t = setup([1, 2], { illustrate: async () => ({ status: "kept" }) });
  t.sqlite.exec("UPDATE article_drafts SET image_url = 'u', image_kind = CASE id WHEN 1 THEN 'generated' ELSE 'editorial' END");
  await startBacklog(t.db, t.deps.enqueue, { limit: 100 });
  for (let i = 0; i < 4; i++) { await t.drain(); await resumeBacklog(t.db, t.deps.enqueue, Date.now() + HOUR); }
  assert.deepEqual(t.live(), [1]);
});

test("lot : messages répétés ou simultanés, une seule étape et la limite respectée", async () => {
  const t = setup([1, 2, 3, 4, 5, 6]);
  await startBacklog(t.db, t.deps.enqueue, { limit: 3 });
  let guard = 60;
  while (t.queue.length && guard--) { const job = t.queue.shift(); await Promise.all([backlogStep(t.deps, job), backlogStep(t.deps, { ...job })]); await backlogStep(t.deps, job); }
  assert.deepEqual(t.live(), [4, 5, 6]); assert.deepEqual(t.paid, [6, 5, 4]);
  // Exécution tuée juste après la publication : l'article compte dans la limite.
  const p = setup([1, 2, 3]); const run = await startBacklog(p.db, p.deps.enqueue, { limit: 2 });
  p.sqlite.prepare("UPDATE article_drafts SET status = 'published', publication_batch = ? WHERE id = 3").run(run!.id); await p.drain();
  assert.deepEqual(p.live(), [2, 3]);
  // Exécution interrompue : le bail expire, le passage horaire reprend au même article.
  const c = setup([1]); await startBacklog(c.db, c.deps.enqueue, {});
  c.sqlite.exec(`UPDATE image_engine_state SET value = json_set(value, '$.seq', 1, '$.lease', 'x', '$.leaseUntil', ${Date.now() + 60_000}) WHERE key = 'publication_backlog'`);
  assert.deepEqual(await c.drain(), ["ignored"]);
  await resumeBacklog(c.db, c.deps.enqueue, Date.now() + HOUR);
  assert.equal(await backlogStep(c.deps, c.queue.shift(), Date.now() + HOUR), "PUBLISHED");
});

test("lot : l'arrêt vaut pour l'article en cours, et un ancien lot n'écrase pas le nouveau", async () => {
  const t = setup([1, 2, 3]); const review = t.deps.review;
  t.deps.review = async (draft) => { await stopBacklog(t.db); return review(draft); };
  await startBacklog(t.db, t.deps.enqueue, { limit: 100 }); await t.drain();
  assert.deepEqual(t.live(), []); assert.equal((await readBacklog(t.db))?.status, "stopped"); assert.equal(t.queue.length, 0);
  t.deps.review = async (draft) => { t.deps.review = review; await stopBacklog(t.db); await startBacklog(t.db, t.deps.enqueue, { limit: 2, budgetUsd: 3 }); return review(draft); };
  await startBacklog(t.db, t.deps.enqueue, { limit: 500, budgetUsd: 30 }); await t.drain();
  const state = await readBacklog(t.db);
  assert.deepEqual([state?.limit, state?.budgetUsd, state?.published], [2, 3, 2]); assert.equal(t.live().length, 2);
  const off = setup([1], { enabled: () => false }); await startBacklog(off.db, off.deps.enqueue, {}); await off.drain();
  assert.deepEqual(off.live(), []); assert.equal((await readBacklog(off.db))?.status, "stopped");
});

test("lot : budget propre, sans entamer celui du jour, sous le plafond commun du mois", async () => {
  const t = setup([1, 2, 3]); const day = new Date().toISOString().slice(0, 10);
  await startBacklog(t.db, t.deps.enqueue, { limit: 100, budgetUsd: 4 });
  const caps = { daily: 3, monthly: 60, backfill: 1.5 }; const batch = { ...caps, batch: { since: day, total: 4 } };
  let spent = 0; while (await reserveSpend(t.db, 0.5, batch, false)) spent += 0.5;
  assert.equal(spent, 4);
  assert.equal(await reserveSpend(t.db, 3, caps, false), true, "le budget du jour est intact");
  assert.equal(await reserveSpend(t.db, 0.1, caps, false), false);
  assert.equal(await reserveSpend(t.db, 3, { ...caps, monthly: 6 }, false, "2099-01-01"), true);
  t.sqlite.exec("INSERT INTO image_generation_budget (day, spent_usd, batch_usd) VALUES ('2099-01-02', 1, 1)");
  assert.equal(await reserveSpend(t.db, 3, { ...caps, monthly: 6 }, false, "2099-01-03"), false, "les dépenses du lot comptent dans le mois");
  assert.equal(await reserveSpend(t.db, 2, { ...caps, monthly: 6 }, false, "2099-01-03"), true);
  assert.equal(await reserveSpend(t.db, 0.5, { ...batch, monthly: 6 }, false, "2099-01-04"), false, "le lot non plus ne dépasse pas le mois");
  await t.drain();
  assert.deepEqual(t.live(), []); assert.match((await readBacklog(t.db))?.note ?? "", /Budget/);
});

test("tri du lot : drames, justice, guerre, élections et santé reconnus, actualité ordinaire admise", () => {
  for (const title of ["Trois personnes tuées dans une fusillade", "Une fillette tuée dans une collision à Lyon", "Féminicide à Toulouse", "Viols de Mazan : le verdict attendu", "Accident mortel sur l'A7", "Bombardements à Gaza", "Cinq ans de prison pour l'ancien maire", "Présidentielle 2027 : les candidats en tête", "Un adolescent porté disparu", "Meurtre à Nice", "Épidémie de grippe", "Des frappes russes sur Kiev", "Un corps retrouvé dans la Seine", "Explosion dans une usine", "Un immeuble s'effondre", "Naufrage d'un bateau", "Saisie record de cocaïne", "Un ministre visé par des soupçons"]) assert.equal(isDelicate(title), true, title);
  for (const title of ["Rennes inaugure une ligne de tramway", "Le PSG s'impose à Marseille", "Apple dévoile son nouveau téléphone", "Le Louvre rouvre sa galerie", "La Bourse de Paris finit en hausse"]) assert.equal(isDelicate(title), false, title);
});

test("lot : vraie photo trouvée → publié ; part d'images IA atteinte → laissé de côté, sans panne", async () => {
  const t = setup([1, 2], { aiShareReached: async () => true });
  t.deps.illustrate = async (draft) => {
    if (draft.id === 1) return { status: "editorial" };
    t.sqlite.prepare("UPDATE article_drafts SET image_url = 'u', image_kind = 'wikimedia' WHERE id = ?").run(draft.id); return { status: "external" };
  };
  await startBacklog(t.db, t.deps.enqueue, { days: 7, limit: 10, budgetUsd: 5 }); await t.drain();
  const state = await readBacklog(t.db);
  assert.deepEqual(t.live(), [2]); assert.equal(state?.skipped.AI_SHARE_REACHED, 1); assert.equal(state?.status, "done");
});
