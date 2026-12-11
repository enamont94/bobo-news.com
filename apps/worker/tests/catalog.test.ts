import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { applyDelta, CATALOG_SCHEMA, resetCatalogForTests, serveList, type CatalogDeps, type ListEntry, type ListSpec } from "../src/cache/catalog";

const entry = (id: string, time: number, category = "Sport", tbl: "articles" | "article_drafts" = "article_drafts", slug = `slug-${id}`): ListEntry =>
  ({ meta: { tbl, id, slug, time, category }, item: { id, slug, title: `Article ${id}`, published_at: new Date(time).toISOString() } });

test("déclencheurs : chaque changement d'un article publié est noté, pas les brouillons", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE articles (id TEXT PRIMARY KEY, slug TEXT, status TEXT, title TEXT); CREATE TABLE article_drafts (id INTEGER PRIMARY KEY, slug TEXT, status TEXT, title TEXT)");
  for (const statement of CATALOG_SCHEMA) db.exec(statement);
  db.exec("INSERT INTO article_drafts (id, slug, status, title) VALUES (1, 'a', 'draft', 'A')");
  db.exec("UPDATE article_drafts SET title = 'A2' WHERE id = 1");
  assert.equal((db.prepare("SELECT COUNT(*) n FROM catalog_changes").get() as { n: number }).n, 0);
  db.exec("UPDATE article_drafts SET status = 'published' WHERE id = 1");
  db.exec("UPDATE article_drafts SET title = 'A3' WHERE id = 1");
  db.exec("INSERT INTO articles (id, slug, status, title) VALUES ('x', 'b', 'published', 'B')");
  db.exec("DELETE FROM articles WHERE id = 'x'");
  const rows = db.prepare("SELECT tbl, row_id, slug FROM catalog_changes ORDER BY id").all() as Array<{ tbl: string; row_id: string; slug: string }>;
  assert.deepEqual(rows.map((row) => `${row.tbl}:${row.row_id}:${row.slug}`), ["article_drafts:1:a", "article_drafts:1:a", "articles:x:b", "articles:x:b"]);
  // Version = dernier identifiant : une seule ligne lue grâce à la clé primaire.
  const plan = (db.prepare("EXPLAIN QUERY PLAN SELECT MAX(id) AS v FROM catalog_changes").all() as Array<{ detail: string }>).map((row) => row.detail).join(" ");
  assert.doesNotMatch(plan, /SCAN catalog_changes$/);
});

test("mise à jour partielle : ajout, retrait, priorité de la table articles, limite", () => {
  const spec: ListSpec = { key: "k", limit: 3, summary: true };
  const snapshot = { version: 10, spec, entries: [entry("1", 300), entry("2", 200), entry("3", 100)] };
  // Nouvel article plus récent : il entre en tête, le plus ancien sort.
  const added = applyDelta(snapshot, new Map([["article_drafts:4", entry("4", 400)]]), 11)!;
  assert.deepEqual(added.entries.map((e) => e.meta.id), ["4", "1", "2"]);
  assert.equal(added.version, 11);
  // Article dépublié dans une liste pleine : reconstruction demandée (un plus ancien doit entrer).
  assert.equal(applyDelta(snapshot, new Map([["article_drafts:2", null]]), 11), null);
  // Version de la table articles pour le même slug : elle remplace le brouillon.
  const replaced = applyDelta(snapshot, new Map([["articles:9", entry("9", 250, "Sport", "articles", "slug-2")]]), 12)!;
  assert.deepEqual(replaced.entries.map((e) => `${e.meta.tbl}:${e.meta.id}`), ["article_drafts:1", "articles:9", "article_drafts:3"]);
  // Autre rubrique : ignorée dans une liste filtrée.
  const sportOnly = applyDelta({ version: 10, spec: { ...spec, category: "sport" }, entries: snapshot.entries }, new Map([["article_drafts:5", entry("5", 500, "Culture")]]), 13)!;
  assert.deepEqual(sportOnly.entries.map((e) => e.meta.id), ["1", "2", "3"]);
});

function fakeBucket() {
  const objects = new Map<string, string>();
  return { objects, bucket: {
    async put(key: string, body: string) { objects.set(key, body); },
    async get(key: string) { const body = objects.get(key); return body === undefined ? null : { text: async () => body }; },
  } as unknown as R2Bucket };
}

test("liste servie depuis R2 ; D1 relu seulement pour les changements ; secours si D1 tombe", async () => {
  resetCatalogForTests();
  const { bucket } = fakeBucket();
  let version = 5;
  let down = false;
  const reads = { full: 0, changed: 0, version: 0 };
  const statement = (sql: string, values: unknown[] = []): any => ({
    bind: (...next: unknown[]) => statement(sql, next),
    first: async () => { if (down) throw new Error("D1_ERROR: unavailable"); reads.version++; return { v: version }; },
    all: async () => { if (down) throw new Error("D1_ERROR"); return { results: values[0] === 5 ? [{ tbl: "article_drafts", row_id: "4" }] : [] }; },
  });
  const deps: CatalogDeps = {
    db: { prepare: (sql: string) => statement(sql) } as unknown as D1Database,
    bucket,
    present: (item) => item,
    fullBuild: async () => { reads.full++; return [entry("1", 300), entry("2", 200)]; },
    loadChanged: async (keys) => { reads.changed += keys.length; return new Map([["article_drafts:4", entry("4", 400)]]); },
  };
  const spec: ListSpec = { key: "liste", limit: 10, summary: true };
  const first = await serveList(deps, spec);
  assert.equal(first.source, "rebuild");
  assert.equal(reads.full, 1);

  // Nouvelle instance (mémoire vide) : la copie R2 suffit, aucune lecture complète.
  resetCatalogForTests();
  const second = await serveList(deps, spec);
  assert.equal(second.source, "r2");
  assert.equal(reads.full, 1);

  // Un article publié : seul cet article est relu.
  resetCatalogForTests();
  version = 6;
  const third = await serveList(deps, spec);
  assert.equal(third.source, "delta");
  assert.equal(reads.full, 1);
  assert.equal(reads.changed, 1);
  assert.deepEqual(JSON.parse(third.body).map((item: { id: string }) => item.id), ["4", "1", "2"]);

  // Panne complète de D1 : la dernière copie est servie.
  resetCatalogForTests();
  down = true;
  const fallback = await serveList(deps, spec);
  assert.equal(fallback.source, "r2-stale");
  assert.deepEqual(JSON.parse(fallback.body).map((item: { id: string }) => item.id), ["4", "1", "2"]);
});

test("R2 indisponible : la liste reste servie depuis D1, sans erreur", async () => {
  resetCatalogForTests();
  const broken = {
    async put() { throw new Error("R2 503: service unavailable"); },
    async get() { throw new Error("R2 503: service unavailable"); },
  } as unknown as R2Bucket;
  const statement = (sql: string): any => ({
    bind: () => statement(sql),
    first: async () => ({ v: 7 }),
    all: async () => ({ results: [] }),
  });
  let full = 0;
  const deps: CatalogDeps = {
    db: { prepare: (sql: string) => statement(sql) } as unknown as D1Database,
    bucket: broken,
    present: (item) => item,
    fullBuild: async () => { full++; return [entry("1", 300)]; },
    loadChanged: async () => new Map(),
  };
  const served = await serveList(deps, { key: "r2-down", limit: 5, summary: true });
  assert.equal(served.source, "rebuild");
  assert.match(served.body, /Article 1/);
  // Deuxième visite : mémoire, pas de nouvelle reconstruction malgré R2 en panne.
  const again = await serveList(deps, { key: "r2-down", limit: 5, summary: true });
  assert.equal(again.source, "memory");
  assert.equal(full, 1);
});
