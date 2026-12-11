import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { CATALOG_SCHEMA } from "../src/cache/catalog";
import { emitStudioWebhook, toStudioArticle } from "../src/studio-webhook";

/** D1 minimal au-dessus de node:sqlite. */
function d1(db: DatabaseSync): D1Database {
  const stmt = (sql: string, args: unknown[] = []): any => ({
    bind: (...a: unknown[]) => stmt(sql, a),
    first: async () => (db.prepare(sql).get(...(args as any[])) as any) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...(args as any[])) }),
    run: async () => (db.prepare(sql).run(...(args as any[])), { success: true }),
  });
  return { prepare: (sql: string) => stmt(sql) } as unknown as D1Database;
}

function setup() {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE articles (id TEXT PRIMARY KEY, slug TEXT, status TEXT, title TEXT, excerpt TEXT, chapo TEXT, content TEXT, category TEXT, published_at TEXT, image_url TEXT, image_kind TEXT, image_credit TEXT, image_alt TEXT, image_source TEXT, source_url TEXT, source_name TEXT, sources_json TEXT, tags_json TEXT, badge TEXT)");
  db.exec("CREATE TABLE article_drafts (id INTEGER PRIMARY KEY, slug TEXT, status TEXT, title TEXT, excerpt TEXT, content TEXT, category TEXT, published_at TEXT, image_url TEXT, image_kind TEXT, image_credit TEXT, tags TEXT)");
  for (const s of CATALOG_SCHEMA) db.exec(s);
  return db;
}

const SECRET = "x".repeat(40);
const env = (db: DatabaseSync) => ({ DB: d1(db), STUDIO_WEBHOOK_URL: "https://gestion.bobo-news.com/webhooks/article", STUDIO_WEBHOOK_SECRET: SECRET, PUBLIC_SITE_URL: "https://bobo-news.com" });

test("désactivé sans configuration ; budget critique : aucune lecture", async () => {
  const db = setup();
  assert.equal((await emitStudioWebhook({ DB: d1(db) }, "ok")).status, "disabled");
  assert.equal((await emitStudioWebhook(env(db), "critical")).status, "skipped_budget");
});

test("mise en service sans rattrapage des anciens articles, puis envoi signé des nouveaux", async () => {
  const db = setup();
  const now = new Date("2026-12-10T10:00:00Z");
  db.exec("INSERT INTO articles (id, slug, status, title, published_at) VALUES ('old', 'ancien', 'published', 'Un ancien article publié', '2026-12-01 08:00:00')");
  const calls: Array<{ body: string; headers: Record<string, string> }> = [];
  const fetcher = (async (_u: string, init: RequestInit) => (calls.push({ body: String(init.body), headers: init.headers as Record<string, string> }), new Response("{}", { status: 200 }))) as unknown as typeof fetch;
  assert.equal((await emitStudioWebhook(env(db), "ok", fetcher, now)).status, "initialized");
  assert.equal((await emitStudioWebhook(env(db), "ok", fetcher, now)).status, "idle");
  assert.equal(calls.length, 0, "aucun ancien article envoyé");

  db.exec(`INSERT INTO articles (id, slug, status, title, chapo, content, category, published_at, image_url, image_kind, image_credit, sources_json, tags_json, badge)
    VALUES ('n1', 'argentine-bresil', 'published', 'L''Argentine bat le Brésil', 'Chapô', 'Texte', 'Sport', '2026-12-10 09:40:00', '/media/a.jpg', 'wikimedia', 'Wikimedia CC BY-SA', '[{"url":"https://afa.com.ar/x","publisher":"AFA"}]', '["Argentine","Brésil"]', 'Flash')`);
  db.exec("INSERT INTO article_drafts (id, slug, status, title, content, category, published_at, image_url, image_kind) VALUES (7, 'brouillon', 'draft', 'Un brouillon', 'x', 'Tech', '2026-12-10 09:00:00', 'https://cdn/x.jpg', 'stock')");
  db.exec("UPDATE article_drafts SET status = 'published', image_kind = 'stock' WHERE id = 7");
  db.exec("UPDATE articles SET title = 'Un ancien article modifié' WHERE id = 'old'");
  const r = await emitStudioWebhook(env(db), "save", fetcher, now);
  assert.equal(r.status, "sent");
  assert.equal(calls.length, 1);
  const { headers, body } = calls[0];
  const expected = `sha256=${createHmac("sha256", SECRET).update(`${headers["x-bobo-timestamp"]}.${body}`).digest("hex")}`;
  assert.equal(headers["x-bobo-signature"], expected);
  const payload = JSON.parse(body);
  assert.equal(payload.event, "articles.batch");
  const slugs = payload.articles.map((a: any) => a.url);
  assert.deepEqual(slugs.sort(), ["https://bobo-news.com/articles/argentine-bresil", "https://bobo-news.com/articles/brouillon"]);
  const arg = payload.articles.find((a: any) => a.id === "bn-argentine-bresil");
  assert.equal(arg.publishedAt, "2026-12-10T09:40:00.000Z");
  assert.equal(arg.image.url, "https://bobo-news.com/media/a.jpg");
  assert.equal(arg.sources[0].publisher, "AFA");
  assert.equal(arg.badge, "Flash");
  // Photo de banque d'images : non transmise (visuel de marque côté Studio).
  assert.equal(payload.articles.find((a: any) => a.id === "bn-brouillon").image, null);
  // Curseur avancé : rien n'est renvoyé au passage suivant.
  assert.equal((await emitStudioWebhook(env(db), "ok", fetcher, now)).status, "idle");
});

test("Studio injoignable : curseur conservé, nouvel essai au passage suivant", async () => {
  const db = setup();
  const now = new Date("2026-12-10T10:00:00Z");
  const ok = (async () => new Response("{}", { status: 200 })) as unknown as typeof fetch;
  await emitStudioWebhook(env(db), "ok", ok, now);
  db.exec("INSERT INTO articles (id, slug, status, title, published_at) VALUES ('n', 'nouveau', 'published', 'Un nouvel article', '2026-12-10 09:50:00')");
  const down = (async () => { throw new Error("connect ECONNREFUSED"); }) as unknown as typeof fetch;
  assert.equal((await emitStudioWebhook(env(db), "ok", down, now)).status, "failed");
  let sent = 0;
  const count = (async () => (sent++, new Response("{}", { status: 200 }))) as unknown as typeof fetch;
  assert.equal((await emitStudioWebhook(env(db), "ok", count, now)).status, "sent");
  assert.equal(sent, 1);
});

test("conversion : aucune donnée inventée, URL non https ignorée", () => {
  const a = toStudioArticle({ slug: "s", title: "Titre de test", excerpt: "E", content: "C", published_at: "2026-12-10 09:00:00", image_url: "http://insecure/x.jpg", image_kind: "specific" }, { DB: {} as D1Database });
  assert.equal(a.image, null);
  assert.deepEqual(a.sources, []);
  assert.deepEqual(a.entities, []);
});
