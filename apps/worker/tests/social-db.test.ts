/**
 * Réseaux sociaux de bout en bout sur une vraie base SQLite (même moteur que D1),
 * avec les API des réseaux simulées : enregistrement des comptes, publication
 * automatique, pas de doublon, nouvelles tentatives limitées.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import {
  adminPublishSocialHandler,
  adminSaveSocialAccountHandler,
  adminSocialHandler,
  publicSocialAccountsHandler,
  runSocialAutomation,
  type SocialEnv,
} from "../src/social";

/** Sous-ensemble de l'API D1 utilisé par le module, au-dessus de node:sqlite. */
function d1(db: DatabaseSync): D1Database {
  const prepare = (sql: string) => {
    let params: unknown[] = [];
    const statement = {
      bind(...values: unknown[]) {
        params = values.map((value) => (value === undefined ? null : value));
        return statement;
      },
      async run() {
        const result = db.prepare(sql).run(...(params as never[]));
        return { success: true, meta: { changes: Number(result.changes) } };
      },
      async all<T>() {
        return { results: db.prepare(sql).all(...(params as never[])) as T[] };
      },
      async first<T>() {
        return (db.prepare(sql).get(...(params as never[])) as T) ?? null;
      },
    };
    return statement;
  };
  return { prepare } as unknown as D1Database;
}

function setup(extra: Partial<SocialEnv> = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE articles (slug TEXT, title TEXT, excerpt TEXT, category TEXT, image_url TEXT, tags_json TEXT, published_at TEXT, status TEXT);
    CREATE TABLE article_drafts (slug TEXT, title TEXT, excerpt TEXT, category TEXT, image_url TEXT, tags TEXT, published_at TEXT, status TEXT);
    CREATE TABLE agent_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, agent TEXT, level TEXT, action TEXT, detail TEXT, ref TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  `);
  const env: SocialEnv = { DB: d1(db), ADMIN_SECRET: "secret", PUBLIC_SITE_URL: "https://bobo-news.com", TELEGRAM_BOT_TOKEN: "bot", TELEGRAM_CHAT_ID: "@bobonews", ...extra };
  return { db, env };
}

function call(env: SocialEnv, method: string, path: string, body?: unknown, params: Record<string, string> = {}) {
  const url = new URL(`https://worker.test${path}`);
  const request = new Request(url, { method, headers: { Authorization: "Bearer secret", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { request, env, url, params };
}

type FetchLog = Array<{ url: string; body: string | null }>;

function mockFetch(handler: (url: string) => Response | undefined): FetchLog {
  const log: FetchLog = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    log.push({ url, body: typeof init?.body === "string" ? init.body : null });
    return handler(url) ?? new Response("not mocked", { status: 500 });
  }) as typeof fetch;
  return log;
}


test("comptes : enregistrement, validation et liste publique", async () => {
  const { env } = setup();
  const bad = await adminSaveSocialAccountHandler(call(env, "PUT", "/admin/social/accounts/instagram", { url: "https://evil.example/bobo" }, { platform: "instagram" }));
  assert.equal(bad.status, 400);
  const ok = await adminSaveSocialAccountHandler(call(env, "PUT", "/admin/social/accounts/instagram", { url: "https://www.instagram.com/bobonews" }, { platform: "instagram" }));
  assert.equal(ok.status, 200);
  // Publication automatique refusée tant que le réseau n'est pas connecté.
  const auto = await adminSaveSocialAccountHandler(call(env, "PUT", "/admin/social/accounts/instagram", { autoPublish: true }, { platform: "instagram" }));
  assert.equal(auto.status, 400);
  await adminSaveSocialAccountHandler(call(env, "PUT", "/admin/social/accounts/x", { url: "https://x.com/bobonews", enabled: false }, { platform: "x" }));
  const pub = (await (await publicSocialAccountsHandler(call(env, "GET", "/social/accounts"))).json()) as { accounts: Array<{ platform: string }> };
  assert.deepEqual(pub.accounts.map((a) => a.platform), ["instagram"], "le compte masqué n'est pas public");
  const unauthorized = await adminSocialHandler({ ...call(env, "GET", "/admin/social"), request: new Request("https://worker.test/admin/social") });
  assert.equal(unauthorized.status, 401);
});

test("publication automatique : une seule fois par article, seulement après activation", async () => {
  const { db, env } = setup();
  const log = mockFetch((url) => {
    if (url.startsWith("https://bobo-news.com/articles/")) return new Response("ok");
    if (url.includes("/getChatMemberCount")) return Response.json({ ok: true, result: 1200 });
    if (url.includes("/getChat")) return Response.json({ ok: true, result: { title: "Bobo News" } });
    if (url.includes("/sendMessage")) return Response.json({ ok: true, result: { message_id: 7, chat: { username: "bobonews" } } });
    return undefined;
  });
  const save = await adminSaveSocialAccountHandler(call(env, "PUT", "/admin/social/accounts/telegram", { url: "https://t.me/bobonews", autoPublish: true }, { platform: "telegram" }));
  assert.equal(save.status, 200);
  // Article paru avant l'activation : jamais publié automatiquement.
  db.prepare("INSERT INTO articles VALUES ('ancien', 'Ancien', 'x', 'Politique', NULL, '[]', ?, 'published')").run(new Date(Date.now() - 3_600_000).toISOString());
  await new Promise((resolve) => setTimeout(resolve, 5));
  db.prepare("INSERT INTO article_drafts VALUES ('nouveau', 'Nouveau & <important>', 'Résumé', 'Monde', NULL, '[\"Europe\"]', ?, 'published')").run(new Date().toISOString());

  const first = await runSocialAutomation(env);
  assert.equal(first.published, 1);
  const sends = log.filter((entry) => entry.url.includes("/sendMessage"));
  assert.equal(sends.length, 1);
  assert.match(sends[0].body ?? "", /Nouveau &amp; &lt;important&gt;/);
  assert.match(sends[0].body ?? "", /utm_source=telegram/);

  const second = await runSocialAutomation(env);
  assert.equal(second.published, 0, "pas de doublon");
  assert.equal(log.filter((entry) => entry.url.includes("/sendMessage")).length, 1);

  const admin = (await (await adminSocialHandler(call(env, "GET", "/admin/social"))).json()) as { accounts: Array<{ platform: string; followers: number | null; canPublish: boolean }>; posts: Array<{ slug: string; status: string; url: string }> };
  assert.equal(admin.accounts.find((a) => a.platform === "telegram")?.followers, 1200);
  assert.deepEqual(admin.posts.map((p) => [p.slug, p.status, p.url]), [["nouveau", "sent", "https://t.me/bobonews/7"]]);
  const logs = db.prepare("SELECT agent, level FROM agent_logs").all();
  assert.deepEqual(logs.map((row) => `${row.agent}:${row.level}`), ["social:success"]);
});

test("échecs : trois tentatives au plus, republication manuelle forcée possible", async () => {
  const { db, env } = setup();
  let fail = true;
  mockFetch((url) => {
    if (url.startsWith("https://bobo-news.com/articles/")) return new Response("ok");
    if (url.includes("/getChat")) return Response.json({ ok: true, result: 3 });
    if (url.includes("/sendMessage")) return fail ? Response.json({ ok: false, description: "Bad Request: chat not found" }, { status: 400 }) : Response.json({ ok: true, result: { message_id: 9 } });
    return undefined;
  });
  await adminSaveSocialAccountHandler(call(env, "PUT", "/admin/social/accounts/telegram", { autoPublish: true }, { platform: "telegram" }));
  await new Promise((resolve) => setTimeout(resolve, 5));
  db.prepare("INSERT INTO articles VALUES ('a1', 'Titre', 'x', 'Monde', NULL, NULL, ?, 'published')").run(new Date().toISOString());

  for (let i = 0; i < 5; i += 1) await runSocialAutomation(env);
  const row = db.prepare("SELECT status, attempts, error FROM social_posts").get() as { status: string; attempts: number; error: string };
  assert.equal(row.status, "failed");
  assert.equal(row.attempts, 3);
  assert.match(row.error, /chat not found/);

  fail = false;
  const manual = (await (await adminPublishSocialHandler(call(env, "POST", "/admin/social/publish", { slug: "a1", platforms: ["telegram"], force: true }))).json()) as { ok: boolean };
  assert.equal(manual.ok, true);
  assert.equal((db.prepare("SELECT status FROM social_posts").get() as { status: string }).status, "sent");
  // Sans « force », un article déjà publié n'est pas renvoyé.
  const again = (await (await adminPublishSocialHandler(call(env, "POST", "/admin/social/publish", { slug: "a1", platforms: ["telegram"] }))).json()) as { results: Array<{ skipped?: boolean }> };
  assert.equal(again.results[0].skipped, true);
  // Un réseau non connecté est signalé, sans appel.
  const notConnected = (await (await adminPublishSocialHandler(call(env, "POST", "/admin/social/publish", { slug: "a1", platforms: ["facebook"] }))).json()) as { ok: boolean; results: Array<{ error: string }> };
  assert.equal(notConnected.ok, false);
  assert.match(notConnected.results[0].error, /pas connecté/);
});

test("article hors ligne : pas de partage", async () => {
  const { db, env } = setup();
  const log = mockFetch((url) => (url.startsWith("https://bobo-news.com/articles/") ? new Response("absent", { status: 404 }) : url.includes("/getChat") ? Response.json({ result: 1 }) : undefined));
  await adminSaveSocialAccountHandler(call(env, "PUT", "/admin/social/accounts/telegram", { autoPublish: true }, { platform: "telegram" }));
  await new Promise((resolve) => setTimeout(resolve, 5));
  db.prepare("INSERT INTO articles VALUES ('masque', 'Titre', 'x', 'Monde', NULL, NULL, ?, 'published')").run(new Date().toISOString());
  await runSocialAutomation(env);
  assert.equal(log.filter((entry) => entry.url.includes("/sendMessage")).length, 0);
});
