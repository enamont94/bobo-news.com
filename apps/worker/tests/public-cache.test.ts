import assert from "node:assert/strict";
import test from "node:test";
import { cacheKey, clearPublicMemoryCache, publicCacheRule, servePublicCached } from "../src/cache/public-cache";
import { levelFor, meterD1, flushD1Budget, d1BudgetState, resetD1BudgetForTests } from "../src/cache/d1-budget";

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

test("budget D1 : lignes lues comptées, seuils et versement en base", async () => {
  resetD1BudgetForTests();
  assert.equal(levelFor(1_000_000), "ok");
  assert.equal(levelFor(3_100_000), "save");
  assert.equal(levelFor(4_300_000), "critical");
  const writes: unknown[][] = [];
  let stored = 0;
  const statement = (sql: string, values: unknown[] = []): any => ({
    bind: (...next: unknown[]) => statement(sql, next),
    all: async () => ({ results: sql.startsWith("SELECT rows_read") ? [{ rows_read: stored }] : [{ id: 1, n: 7 }], meta: { rows_read: sql.startsWith("SELECT rows_read") ? 1 : 250 } }),
    run: async () => { if (sql.startsWith("INSERT INTO d1_budget")) { writes.push(values); stored += Number(values[1]); } return { meta: { rows_read: 0 } }; },
    first: async () => (sql.startsWith("SELECT rows_read") ? { rows_read: stored } : { id: 1 }),
  });
  const raw = { prepare: (sql: string) => statement(sql), batch: async () => [] } as unknown as D1Database;
  const metered = meterD1(raw);
  assert.equal(await metered.prepare("SELECT COUNT(*) AS n FROM t WHERE x = ?").bind(1).first("n"), 7);
  await metered.prepare("SELECT * FROM t").all();
  await flushD1Budget(raw, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0][1], 500);
  const state = await d1BudgetState(raw);
  assert.equal(state.rowsRead, 500);
  assert.equal(state.level, "ok");
});
