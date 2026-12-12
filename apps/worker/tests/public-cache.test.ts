import assert from "node:assert/strict";
import test from "node:test";
import { cacheKey, clearPublicMemoryCache, markDatabaseDegraded, publicCacheRule, servePublicCached } from "../src/cache/public-cache";
import { atLeast, classifyQuery, d1BudgetState, featureOverBudget, flushD1Budget, levelFor, meterD1, outageSimulationUntil, recordCacheEvent, resetD1BudgetForTests } from "../src/cache/d1-budget";

function memoryBucket() {
  const objects = new Map<string, { body: string; customMetadata: Record<string, string> }>();
  return {
    objects,
    bucket: {
      async put(key: string, body: string, options: { customMetadata: Record<string, string> }) { objects.set(key, { body, customMetadata: options.customMetadata }); },
      async get(key: string) {
        const object = objects.get(key);
        return object ? { text: async () => object.body, customMetadata: object.customMetadata, uploaded: new Date() } : null;
      },
      async head(key: string) { return objects.has(key) ? {} : null; },
    } as unknown as R2Bucket,
  };
}

test("seules les lectures publiques sont mises en cache", () => {
  const rule = (path: string, method = "GET", auth = false) => publicCacheRule(method, new URL(`https://w.dev${path}`), auth);
  assert.ok(rule("/articles?limit=500&summary=1"));
  assert.ok(rule("/articles/mon-article"));
  assert.ok(rule("/article-seo/mon-article"));
  assert.equal(rule("/articles/admin"), null);
  assert.equal(rule("/articles/admin/12"), null);
  assert.equal(rule("/articles/mon-article", "POST"), null);
  assert.equal(rule("/articles/mon-article", "GET", true), null);
  assert.equal(rule("/admin/office"), null);
  assert.equal(cacheKey(new URL("https://w.dev/articles?summary=1&limit=500")), cacheKey(new URL("https://w.dev/articles?limit=500&summary=1")));
});

test("D1 sollicité une fois, puis réponse en mémoire ; copie R2 servie si D1 tombe", async () => {
  clearPublicMemoryCache();
  const { bucket, objects } = memoryBucket();
  const env = { MEDIA_BUCKET: bucket };
  const url = new URL("https://w.dev/articles/test-cache");
  const rule = { ttlMs: 60_000, snapshotEveryMs: 60_000 };
  const pending: Promise<unknown>[] = [];
  let calls = 0;
  const live = async () => { calls++; return Response.json({ slug: "test-cache", title: "Titre" }); };

  const first = await servePublicCached(env, url, rule, live, (p) => pending.push(p));
  await Promise.all(pending);
  assert.equal(first.headers.get("x-bobo-cache"), "live");
  const second = await servePublicCached(env, url, rule, live, (p) => pending.push(p));
  assert.equal(second.headers.get("x-bobo-cache"), "memory");
  assert.equal(calls, 1);
  assert.equal(objects.size, 1);

  // Quota D1 épuisé : la copie de secours est servie avec le même contenu.
  clearPublicMemoryCache();
  const down = async () => Response.json({ error: "D1_ERROR: Your account has exceeded D1's free tier daily row read limit." }, { status: 500 });
  const fallback = await servePublicCached(env, url, rule, down, (p) => pending.push(p));
  assert.equal(fallback.status, 200);
  assert.equal(fallback.headers.get("x-bobo-cache"), "snapshot-fallback");
  assert.deepEqual(await fallback.json(), { slug: "test-cache", title: "Titre" });

  // Tant que D1 est marqué indisponible, la copie est servie sans relancer la base.
  clearPublicMemoryCache();
  let downCalls = 0;
  const again = await servePublicCached(env, url, rule, async () => { downCalls++; return down(); }, (p) => pending.push(p));
  assert.equal(again.headers.get("x-bobo-cache"), "snapshot");
  assert.equal(downCalls, 0);
});

test("un 404 n'est pas remplacé par une copie", async () => {
  clearPublicMemoryCache();
  const { bucket } = memoryBucket();
  const response = await servePublicCached({ MEDIA_BUCKET: bucket }, new URL("https://w.dev/articles/inconnu"), { ttlMs: 1000, snapshotEveryMs: 1000 }, async () => Response.json({ error: "Not found" }, { status: 404 }), () => undefined);
  assert.equal(response.status, 404);
});

test("budget D1 : lignes lues comptées par fonctionnalité, seuils et versement en base", async () => {
  resetD1BudgetForTests();
  assert.equal(levelFor(100_000), "ok");
  assert.equal(levelFor(260_000), "watch");
  assert.equal(levelFor(380_000), "warn");
  assert.equal(levelFor(460_000), "economy");
  assert.equal(levelFor(600_000), "economy");
  assert.equal(levelFor(1_100_000), "suspend");
  assert.equal(levelFor(1_600_000), "protect");
  assert.equal(levelFor(4_300_000), "critical");
  assert.ok(atLeast("protect", "economy"));
  assert.ok(!atLeast("warn", "economy"));
  assert.equal(classifyQuery("SELECT COUNT(*) FROM llm_calls WHERE ok = 1"), "ai");
  assert.equal(classifyQuery("SELECT * FROM article_drafts WHERE slug = ?"), "article");
  const writes: unknown[][] = [];
  const featureWrites: unknown[][] = [];
  let stored = 0;
  const statement = (sql: string, values: unknown[] = []): any => ({
    sql, values,
    bind: (...next: unknown[]) => statement(sql, next),
    all: async () => ({ results: [{ id: 1, n: 7 }], meta: { rows_read: 250 } }),
    run: async () => { if (sql.startsWith("INSERT INTO d1_budget ")) { writes.push(values); stored += Number(values[1]); } return { meta: { rows_read: 0 } }; },
  });
  const raw = {
    prepare: (sql: string) => statement(sql),
    batch: async (list: any[]) => list.map((st) => {
      if (st.sql.startsWith("INSERT INTO d1_budget_features")) { featureWrites.push(st.values); return { results: [], meta: {} }; }
      if (st.sql.startsWith("INSERT INTO d1_budget ")) { writes.push(st.values); stored += Number(st.values[1]); return { results: [], meta: {} }; }
      if (st.sql.startsWith("SELECT rows_read")) return { results: [{ rows_read: stored }], meta: { rows_read: 1 } };
      return { results: featureWrites.filter((v) => !(st.sql.includes("NOT LIKE") && String(v[1]).includes(":"))).map((v) => ({ feature: v[1], rows_read: v[2] })), meta: { rows_read: 1 } };
    }),
  } as unknown as D1Database;
  const metered = meterD1(raw);
  assert.equal(await metered.prepare("SELECT COUNT(*) AS n FROM llm_calls WHERE x = ?").bind(1).first("n"), 7);
  await metered.prepare("SELECT * FROM raw_items").all();
  recordCacheEvent("memory");
  await flushD1Budget(raw, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0][1], 500);
  assert.deepEqual(featureWrites.map((v) => [v[1], v[2], v[3]]).sort(), [["ai", 250, 1], ["cache:memory", 0, 1], ["pipeline", 250, 1]]);
  const light = await d1BudgetState(raw);
  assert.equal(light.rowsRead, 500);
  assert.deepEqual(light.features, {}); // chemin public : total seul (1 ligne)
  resetD1BudgetForTests();
  const state = await d1BudgetState(raw, { features: true });
  assert.equal(state.rowsRead, 500);
  assert.equal(state.level, "ok");
  assert.equal(state.features.ai, 250);
  assert.equal(state.features["cache:memory"], undefined);
  assert.ok(!featureOverBudget(state, "ai"));
  assert.ok(featureOverBudget({ features: { ai: 60_000 } }, "ai"));
});

test("panne simulée globale : fin automatique à l'heure prévue", () => {
  const now = Date.parse("2026-12-12T01:00:00Z");
  assert.equal(outageSimulationUntil("2026-12-12T01:05:00Z", now), Date.parse("2026-12-12T01:05:00Z"));
  assert.equal(outageSimulationUntil("2026-12-12T00:59:00Z", now), null);
  assert.equal(outageSimulationUntil("0", now), null);
  assert.equal(outageSimulationUntil(undefined, now), null);
  assert.equal(outageSimulationUntil("1", now), Number.POSITIVE_INFINITY);
});

test("lectures simultanées identiques : une seule exécution du handler", async () => {
  clearPublicMemoryCache();
  const { bucket } = memoryBucket();
  const url = new URL("https://w.dev/articles/coalesce-test");
  let calls = 0;
  const handler = async () => { calls++; await new Promise((r) => setTimeout(r, 20)); return Response.json({ ok: 1 }); };
  const [a, b, c] = await Promise.all([1, 2, 3].map(() => servePublicCached({ MEDIA_BUCKET: bucket }, url, { ttlMs: 1000, snapshotEveryMs: 1000 }, handler, () => undefined)));
  assert.equal(calls, 1);
  assert.deepEqual([a, b, c].map((r) => r.headers.get("x-bobo-cache")).sort(), ["coalesced", "coalesced", "live"]);
  assert.deepEqual(await c.json(), { ok: 1 });
});

test("panne simulée sur une requête : copie R2 servie, mémoire ignorée, aucune bascule globale", async () => {
  clearPublicMemoryCache();
  const { bucket } = memoryBucket();
  const url = new URL("https://w.dev/articles/sim-test");
  const rule = { ttlMs: 60_000, snapshotEveryMs: 0 };
  const pending: Promise<unknown>[] = [];
  await servePublicCached({ MEDIA_BUCKET: bucket }, url, rule, async () => Response.json({ v: "live" }), (p) => pending.push(p));
  await Promise.all(pending);
  const sim = await servePublicCached({ MEDIA_BUCKET: bucket }, url, rule, async () => { throw new Error("D1_ERROR: database is unavailable"); }, () => undefined, { bypassMemory: true, simulatedOutage: true });
  assert.equal(sim.headers.get("x-bobo-cache"), "snapshot");
  assert.deepEqual(await sim.json(), { v: "live" });
  // Les visiteurs normaux continuent d'être servis par la mémoire / D1.
  const normal = await servePublicCached({ MEDIA_BUCKET: bucket }, url, rule, async () => Response.json({ v: "live2" }), () => undefined);
  assert.equal(normal.headers.get("x-bobo-cache"), "memory");
});

test("page d'article : copie R2 récente servie sans lire D1 ; copie trop ancienne ignorée", async () => {
  const objects = new Map<string, { body: string; storedAt: string }>();
  const env = { MEDIA_BUCKET: {
    async get(key: string) { const o = objects.get(key); return o ? { text: async () => o.body, customMetadata: { contentType: "application/json", storedAt: o.storedAt }, uploaded: new Date(o.storedAt) } : null; },
    async put(key: string, body: string, options: any) { objects.set(key, { body, storedAt: options.customMetadata.storedAt }); },
  } as unknown as R2Bucket };
  const url = new URL("https://w.example/articles/un-article");
  const rule = publicCacheRule("GET", url, false)!;
  assert.ok(rule.snapshotFirstMs);
  markDatabaseDegraded(0); // état laissé par les tests de panne précédents
  let d1 = 0;
  const handler = async () => { d1++; return Response.json({ slug: "un-article", v: d1 }); };
  const waits: Promise<unknown>[] = [];
  // Premier passage : pas de copie, lecture D1 puis copie écrite.
  const first = await servePublicCached(env, url, rule, handler, (p) => waits.push(p));
  await Promise.all(waits);
  assert.equal(first.headers.get("x-bobo-cache"), "live");
  assert.equal(d1, 1);
  // Nouvelle instance (mémoire vide) : copie récente, D1 non sollicitée.
  clearPublicMemoryCache();
  const second = await servePublicCached(env, url, rule, handler, () => undefined);
  assert.equal(second.headers.get("x-bobo-cache"), "snapshot-fresh");
  assert.equal(d1, 1);
  // Copie de plus de 24 h : relue dans D1.
  for (const [key, value] of objects) objects.set(key, { ...value, storedAt: new Date(Date.now() - 25 * 3_600_000).toISOString() });
  clearPublicMemoryCache();
  const third = await servePublicCached(env, url, rule, handler, () => undefined);
  assert.equal(third.headers.get("x-bobo-cache"), "live");
  assert.equal(d1, 2);
});
