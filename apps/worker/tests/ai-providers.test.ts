import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { AllProvidersFailedError, AUTH_OPEN_MS, backoffMs, canCall, closedState, failover, geminiChat, GeminiError, nextState, readBreakers, saveBreaker, withBackoff, type BreakerState, type ProviderAttempt, type ProviderName } from "../src/content/ai-providers";
import { alreadyProcessed, enqueue, laneFor, laneOfQueue, markProcessed } from "../src/ops/queues";

const t0 = Date.parse("2026-12-13T18:00:00Z");
const fresh = () => ({ "workers-ai": closedState("workers-ai"), openrouter: closedState("openrouter"), gemini: closedState("gemini") }) as Record<ProviderName, BreakerState>;
const fail = (status: number | null, message = "panne") => Object.assign(new Error(message), { status });
const attempt = (name: ProviderName, call: () => Promise<string>, configured = true): ProviderAttempt<string> => ({
  name, configured, call, classify: (error) => ({ ok: false, status: (error as { status?: number | null }).status ?? null, error: String((error as Error).message) }),
});

function sqliteD1(db: DatabaseSync) {
  const statement = (sql: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => statement(sql, next),
    run: async () => { db.prepare(sql).run(...(values as never[])); return { meta: {} }; },
    first: async () => db.prepare(sql).get(...(values as never[])) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...(values as never[])) }),
  });
  return { prepare: (sql: string) => statement(sql), batch: async (list: Array<{ run: () => Promise<unknown> }>) => Promise.all(list.map((item) => item.run())) } as unknown as D1Database;
}

test("Workers AI indisponible : bascule sur OpenRouter sans arrêter la production", async () => {
  const breakers = fresh();
  const saved: BreakerState[] = [];
  const result = await failover([
    attempt("workers-ai", async () => { throw fail(503, "Workers AI : 3040 capacity"); }),
    attempt("openrouter", async () => "article"),
    attempt("gemini", async () => "jamais appelé"),
  ], breakers, async (state) => { saved.push(state); }, () => t0);
  assert.deepEqual(result, { provider: "openrouter", result: "article" });
  assert.equal(breakers["workers-ai"].failures, 1);
  assert.equal(breakers["workers-ai"].state, "closed", "un seul échec ne désactive pas le fournisseur principal");
});

test("OpenRouter renvoie 401 : désactivé 6 h, Gemini prend le relais, puis OpenRouter n'est plus appelé", async () => {
  const breakers = fresh();
  let openRouterCalls = 0;
  const chain = () => [
    attempt("workers-ai", async () => { throw fail(429, "4006 allocation"); }),
    attempt("openrouter", async () => { openRouterCalls++; throw fail(401, "OpenRouter HTTP 401 : User not found."); }),
    attempt("gemini", async () => "article gemini"),
  ];
  assert.equal((await failover(chain(), breakers, async () => undefined, () => t0)).provider, "gemini");
  assert.equal(breakers.openrouter.state, "open");
  assert.equal(breakers.openrouter.openedUntil, t0 + AUTH_OPEN_MS);
  await failover(chain(), breakers, async () => undefined, () => t0 + 60_000);
  assert.equal(openRouterCalls, 1, "clé refusée : aucun appel inutile pendant 6 h");
});

test("429 avec Retry-After : désactivation temporaire puis réactivation automatique après récupération", () => {
  let state = nextState(closedState("gemini"), { ok: false, status: 429, error: "quota", retryAfterMs: 90_000 }, t0);
  assert.equal(state.state, "open");
  assert.equal(canCall(state, t0 + 89_000), false);
  assert.equal(canCall(state, t0 + 91_000), true, "semi-ouvert : un essai de reprise");
  // Essai de reprise en échec : rouvert plus longtemps (backoff exponentiel).
  const reopened = nextState(state, { ok: false, status: 500, error: "panne" }, t0 + 91_000);
  assert.equal(reopened.openedUntil, t0 + 91_000 + backoffMs(2));
  // Essai de reprise réussi : refermé, compteurs remis à zéro.
  state = nextState(reopened, { ok: true }, t0 + 91_000 + backoffMs(2) + 1);
  assert.deepEqual([state.state, state.failures, state.trips], ["closed", 0, 0]);
});

test("pannes répétées : ouverture après 3 échecs, backoff 2, 4, 8… plafonné à 60 min", () => {
  let state = closedState("workers-ai");
  for (let index = 0; index < 2; index++) state = nextState(state, { ok: false, status: 503, error: "x" }, t0);
  assert.equal(state.state, "closed");
  state = nextState(state, { ok: false, status: 503, error: "x" }, t0);
  assert.equal(state.state, "open");
  assert.deepEqual([1, 2, 3, 10].map(backoffMs), [120_000, 240_000, 480_000, 3_600_000]);
});

test("tous les fournisseurs en panne : erreur explicite, aucun fournisseur non configuré appelé", async () => {
  let geminiCalled = false;
  await assert.rejects(failover([
    attempt("workers-ai", async () => { throw fail(503); }),
    attempt("openrouter", async () => { throw fail(500); }),
    attempt("gemini", async () => { geminiCalled = true; return "x"; }, false),
  ], fresh(), async () => undefined, () => t0), AllProvidersFailedError);
  assert.equal(geminiCalled, false);
});

test("plafond de dépense atteint : fournisseur sauté sans être compté comme en panne", async () => {
  const breakers = fresh();
  const result = await failover([
    { ...attempt("workers-ai", async () => "x"), precheck: async () => "budget mensuel atteint" },
    attempt("openrouter", async () => "secours"),
  ], breakers, async () => undefined, () => t0);
  assert.equal(result.provider, "openrouter");
  assert.equal(breakers["workers-ai"].failures, 0);
});

test("retry : backoff exponentiel sur 5xx, jamais sur 429 ni 401", async () => {
  const delays: number[] = [];
  let calls = 0;
  const value = await withBackoff(async () => { if (++calls < 3) throw fail(503); return "ok"; }, { attempts: 3, statusOf: (error) => (error as { status: number }).status, sleep: async (ms) => { delays.push(ms); } });
  assert.equal(value, "ok");
  assert.deepEqual(delays, [1000, 2000]);
  for (const status of [429, 401]) {
    let tries = 0;
    await assert.rejects(withBackoff(async () => { tries++; throw fail(status); }, { attempts: 3, statusOf: (error) => (error as { status: number }).status, sleep: async () => undefined }));
    assert.equal(tries, 1);
  }
});

test("Gemini : clé en en-tête, jamais dans l'URL ; 429 transmet Retry-After", async () => {
  let seen: { url: string; key: string | null } | null = null;
  const ok = (async (url: string, init: RequestInit) => {
    seen = { url, key: new Headers(init.headers).get("x-goog-api-key") };
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Texte" }] } }] }), { status: 200 });
  }) as unknown as typeof fetch;
  const result = await geminiChat("SECRET-KEY", { systemPrompt: "s", userPrompt: "u" }, ok);
  assert.equal(result.text, "Texte");
  assert.equal(seen!.key, "SECRET-KEY");
  assert.equal(seen!.url.includes("SECRET-KEY"), false);
  const limited = (async () => new Response(JSON.stringify({ error: { message: "Resource exhausted" } }), { status: 429, headers: { "retry-after": "30" } })) as unknown as typeof fetch;
  await assert.rejects(geminiChat("K", { systemPrompt: "s", userPrompt: "u" }, limited), (error: unknown) => error instanceof GeminiError && error.status === 429 && error.retryAfterMs === 30_000 && !error.message.includes("K\""));
});

test("disjoncteurs persistés dans D1 et relus ; D1 illisible = tous fermés (la production continue)", async () => {
  const db = sqliteD1(new DatabaseSync(":memory:"));
  await saveBreaker(db, nextState(closedState("openrouter"), { ok: false, status: 401, error: "User not found" }, t0));
  const states = await readBreakers(db);
  assert.equal(states.openrouter.state, "open");
  assert.equal(states["workers-ai"].state, "closed");
  const broken = { prepare: () => { throw new Error("D1_ERROR"); } } as unknown as D1Database;
  assert.equal((await readBreakers(broken)).openrouter.state, "closed");
});

test("files : routage par étape, repli sur l'ancienne file, message reçu deux fois traité une seule fois", async () => {
  assert.equal(laneFor("ingest_rss"), "ingestion");
  assert.equal(laneFor("draft"), "generation");
  assert.equal(laneFor("editorial_retry"), "validation");
  assert.equal(laneFor("editorial_publish"), "publication");
  assert.equal(laneFor("image_backfill"), "media");
  assert.equal(laneFor("social_notify"), "social");
  assert.equal(laneOfQueue("news-dead-letter"), "deadLetter");
  assert.equal(laneOfQueue("bobonews-news-queue"), "legacy");
  const sent: string[] = [];
  const queue = (name: string) => ({ send: async () => { sent.push(name); }, sendBatch: async () => undefined }) as unknown as Queue;
  await enqueue({ NEWS_QUEUE: queue("legacy"), Q_PUBLICATION: queue("news-publication") }, { type: "editorial_publish" });
  await enqueue({ NEWS_QUEUE: queue("legacy") }, { type: "editorial_publish" });
  assert.deepEqual(sent, ["news-publication", "legacy"]);
  const db = sqliteD1(new DatabaseSync(":memory:"));
  assert.equal(await alreadyProcessed(db, "msg-1"), false);
  await markProcessed(db, "msg-1", "publication", "editorial_publish");
  assert.equal(await alreadyProcessed(db, "msg-1"), true);
});
