import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { hasPublicationPhoto } from "../src/media/publication-photo";

test("publication requires the exact reviewed, authorized HD asset", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    sqlite.exec(`CREATE TABLE articles (id TEXT, featured_image_media_id TEXT, image_strategy TEXT, image_url TEXT);
      CREATE TABLE photo_branding (article_id TEXT, branded_url TEXT, state TEXT);
      CREATE TABLE media_assets (id TEXT, rights_status TEXT, validation_status TEXT, status TEXT, width INTEGER, height INTEGER, copyright_notice TEXT, public_url_article TEXT);
      INSERT INTO articles VALUES ('a', 'm', 'v4', 'https://media.example/a.webp');
      INSERT INTO media_assets VALUES ('m', 'authorized', 'validated', 'active', 1200, 675, 'CC BY 4.0', 'https://media.example/a.webp');`);
    const db = { prepare: (sql: string) => ({ bind: (...values: Array<string | number>) => ({ first: async () => sqlite.prepare(sql).get(...values) }) }) } as never;
    assert.equal(await hasPublicationPhoto(db, "articles", "a"), true);
    for (const mutation of ["UPDATE articles SET image_strategy = 'v3'", "UPDATE media_assets SET rights_status = 'pending_review'", "UPDATE media_assets SET width = 600", "UPDATE media_assets SET copyright_notice = ''", "UPDATE articles SET image_url = 'https://other.example/b.webp'"]) {
      sqlite.exec("SAVEPOINT policy_test");
      sqlite.exec(mutation);
      assert.equal(await hasPublicationPhoto(db, "articles", "a"), false, mutation);
      sqlite.exec("ROLLBACK TO policy_test; RELEASE policy_test");
    }
    // Déclinaison marquée (logo + rubrique) de la même photo : acceptée seulement si enregistrée.
    sqlite.exec("UPDATE articles SET image_url = 'https://media.example/branded.webp'");
    assert.equal(await hasPublicationPhoto(db, "articles", "a"), false);
    sqlite.exec("INSERT INTO photo_branding VALUES ('a', 'https://media.example/branded.webp', 'done')");
    assert.equal(await hasPublicationPhoto(db, "articles", "a"), true);
    sqlite.exec("UPDATE photo_branding SET state = 'error'");
    assert.equal(await hasPublicationPhoto(db, "articles", "a"), false);
  } finally { sqlite.close(); }
});
