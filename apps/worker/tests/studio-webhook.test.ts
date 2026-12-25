import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { CATALOG_SCHEMA } from "../src/cache/catalog";
import { emitStudioWebhook, toStudioArticle, parseLegacyCredit } from "../src/studio-webhook";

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

test("provenance : original non signé, auteur et licence structurés, rien d'inventé", async () => {
  const legacy = "Photo d'archives · Grégor Sauvagère / Wikimedia Commons (CC BY-SA 4.0) · Recadrage et signature Bobo News · https://creativecommons.org/licenses/by-sa/4.0 · https://commons.wikimedia.org/wiki/File:David_Lisnard_en_2026.jpg";
  assert.deepEqual(parseLegacyCredit(legacy), { licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", sourcePage: "https://commons.wikimedia.org/wiki/File:David_Lisnard_en_2026.jpg", author: "Grégor Sauvagère", license: "CC BY-SA 4.0", label: "Photo d'archive" });
  assert.deepEqual(parseLegacyCredit("AFP"), {});
  assert.equal(parseLegacyCredit("Photo d'illustration · Wikimedia Commons (CC0) · https://commons.wikimedia.org/wiki/File:X.jpg").author, undefined, "aucun auteur inventé");

  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE catalog_changes (id INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT, row_id TEXT, op TEXT, changed_at TEXT)");
  db.exec("CREATE TABLE articles (id TEXT PRIMARY KEY, slug TEXT, status TEXT, title TEXT, excerpt TEXT, content TEXT, category TEXT, published_at TEXT, image_url TEXT, image_kind TEXT, image_credit TEXT, featured_image_media_id TEXT)");
  db.exec("CREATE TABLE article_drafts (id INTEGER PRIMARY KEY, slug TEXT, status TEXT, title TEXT, published_at TEXT)");
  db.exec("CREATE TABLE media_assets (id TEXT PRIMARY KEY, storage_key_original TEXT)");
  db.exec("CREATE TABLE photo_provenance (media_id TEXT, article_key TEXT, author TEXT, license TEXT, license_url TEXT, source_page_url TEXT, taken_at TEXT, archive_label TEXT, score INTEGER)");
  db.exec("CREATE TABLE resilience_state (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT)");
  db.exec("INSERT INTO resilience_state (key, value) VALUES ('studio_webhook_cursor', '0')");
  db.exec(`INSERT INTO articles VALUES ('a1', 'arg', 'published', 'L''Argentine bat le Brésil 2-1', 'E', 'C', 'Sport', '2026-12-10 09:00:00', 'https://bobo-news.com/media/articles/a1/cover.webp', 'specific', 'Photo · X / Wikimedia Commons (CC BY 2.0) · Recadrage et signature Bobo News', 'm1')`);
  db.exec("INSERT INTO media_assets VALUES ('m1', 'articles/a1/original-abc.jpg')");
  db.exec("INSERT INTO photo_provenance VALUES ('m1', 'a1', 'Jane Doe', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', 'https://commons.wikimedia.org/wiki/File:Arg.jpg', '2026-12-09', NULL, 92)");
  db.exec("INSERT INTO catalog_changes (tbl, row_id, op) VALUES ('articles', 'a1', 'update')");
  let body = "";
  const fetcher = (async (_u: string, init: RequestInit) => ((body = String(init.body)), new Response("{}", { status: 200 }))) as unknown as typeof fetch;
  const r = await emitStudioWebhook({ DB: d1(db), STUDIO_WEBHOOK_URL: "https://gestion.bobo-news.com/api/social/webhook/article", STUDIO_WEBHOOK_SECRET: "s".repeat(40), MEDIA_PUBLIC_URL: "https://bobo-news.com/media" }, "ok", fetcher, new Date("2026-12-10T12:00:00Z"));
  assert.equal(r.status, "sent");
  const img = JSON.parse(body).articles[0].image;
  assert.equal(img.original, "https://bobo-news.com/media/articles/a1/original-abc.jpg");
  assert.equal(img.author, "Jane Doe");
  assert.equal(img.license, "CC BY-SA 4.0");
  assert.equal(img.licenseUrl, "https://creativecommons.org/licenses/by-sa/4.0/");
  assert.equal(img.sourcePage, "https://commons.wikimedia.org/wiki/File:Arg.jpg");
  assert.equal(img.takenAt, "2026-12-09");
  assert.equal(img.score, 92);
  assert.equal(img.label, undefined);
});

test("Studio reçoit la photo brute ou aucune composition", () => {
  const env = { DB: {} as D1Database };
  const original = "https://bobo-news.com/media/articles/x/original-a.jpg";
  for (const path of ["media/articles/x/cover.webp", "social/x/story-abc.jpg", "cdn-cgi/image/w=20/%252Fpreview%252Fx.png", "thumbs/a.jpg"]) {
    const row = { slug: "test", title: "Test photo", published_at: "2026-12-10 09:00:00", image_kind: "specific", image_url: "https://bobo-news.com/" + path };
    assert.equal(toStudioArticle(row, env)?.image, null);
    assert.equal(toStudioArticle(row, env, { original })?.image?.url, original);
    assert.equal(toStudioArticle(row, env, { original: row.image_url })?.image, null);
  }
});

test("illustration générée : copie avec mention IA transmise, jamais l'original du fournisseur", () => {
  const url = "https://m.example/media/articles/1/gen-0123456789abcdef/article.webp";
  const { image } = toStudioArticle({ slug: "a", title: "A", image_url: url, image_kind: "generated", image_credit: "Illustration générée par intelligence artificielle — Bobo News" }, { MEDIA_PUBLIC_URL: "https://m.example/media" } as never, { original: "https://m.example/media/originals/draft-1/gen_x.png" });
  assert.equal(image?.url, url.replace("article.webp", "studio.jpg"));
  assert.equal(image?.original, image?.url);
  assert.equal(image?.label, "Illustration générée par IA");
  assert.match(image?.credit ?? "", /intelligence artificielle/);
});
