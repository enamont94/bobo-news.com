import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { PHOTO_DUE_WHERE, PHOTO_PENDING_WHERE, PHOTO_STRATEGY_COUNTS_SQL, PHOTO_STRATEGY_RECENT_SQL } from "../src/media/photo-automation";

test("catalogue upgrade includes old approved images and drafts, retries later, and terminates", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE articles (id TEXT, status TEXT, image_strategy TEXT, image_search_completed_at TEXT, updated_at TEXT, image_kind TEXT)");
    const insert = db.prepare("INSERT INTO articles (id, status, image_strategy, image_search_completed_at, updated_at) VALUES (?, ?, ?, ?, ?)");
    for (const [id, status, strategy] of [["legacy", "published", "v3"], ["draft", "draft", null], ["done", "published", "v4"], ["retry", "published", "v4-retry"], ["archived", "archived", null]]) {
      insert.run(id, status, strategy, new Date().toISOString(), new Date().toISOString());
    }
    assert.deepEqual(db.prepare(`SELECT id FROM articles WHERE ${PHOTO_DUE_WHERE} ORDER BY id`).all().map(row => row.id), ["draft", "legacy"]);
    assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM articles WHERE ${PHOTO_PENDING_WHERE}`).get()?.n, 3);
    db.exec("UPDATE articles SET image_search_completed_at = datetime('now', '-2 hours') WHERE id = 'retry'");
    assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM articles WHERE ${PHOTO_DUE_WHERE}`).get()?.n, 3);
    // Visuel éditorial : retenté seulement après 6 h.
    db.exec("INSERT INTO articles VALUES ('svg', 'published', 'v4', datetime('now', '-1 hour'), datetime('now', '-1 hour'), 'editorial')");
    assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM articles WHERE id = 'svg' AND ${PHOTO_DUE_WHERE}`).get()?.n, 0);
    db.exec("UPDATE articles SET image_search_completed_at = datetime('now', '-7 hours') WHERE id = 'svg'");
    assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM articles WHERE id = 'svg' AND ${PHOTO_DUE_WHERE}`).get()?.n, 1);
  } finally { db.close(); }
});

test("photo monitoring counts articles and drafts using the production queries", () => {
  const db = new DatabaseSync(":memory:");
  try {
    for (const table of ["articles", "article_drafts"]) {
      db.exec(`CREATE TABLE ${table} (
        id TEXT, title TEXT, slug TEXT, status TEXT, image_strategy TEXT,
        image_search_completed_at TEXT, updated_at TEXT, image_kind TEXT,
        image_url TEXT, image_credit TEXT, image_search_provider TEXT, image_source_page TEXT
      )`);
    }
    db.exec(`
      INSERT INTO articles (id, status, image_url) VALUES ('old', 'published', NULL);
      INSERT INTO articles (id, status, image_strategy) VALUES ('retry', 'draft', 'v4-retry');
      INSERT INTO article_drafts (id, status, image_strategy, image_kind, image_url)
        VALUES ('approved', 'published', 'v4', 'photo', 'photo.webp');
      INSERT INTO article_drafts (id, status, image_strategy) VALUES ('queued', 'ready', 'v4-queued');
      INSERT INTO article_drafts (id, status) VALUES ('excluded', 'archived');
      INSERT INTO article_drafts (id, status, image_strategy, image_kind, image_url, image_search_provider)
        VALUES ('web', 'ready', 'v4', 'specific', 'web.webp', 'google-cse');
      INSERT INTO article_drafts (id, status, image_strategy, image_kind, image_url, image_search_provider, updated_at)
        VALUES ('ai', 'ready', 'v4', 'editorial', 'ai.webp', 'bobo-ai', datetime('now'));
    `);

    const totals = db.prepare(PHOTO_STRATEGY_COUNTS_SQL).get();
    assert.deepEqual({ ...totals }, { published: 2, replaced: 3, queued: 1, kept: 1, remaining: 1, without_photo: 1, internet: 1, ai_generated: 1 });
    assert.deepEqual(db.prepare(PHOTO_STRATEGY_RECENT_SQL).all().map(({ id }) => id), ["approved"]);
  } finally {
    db.close();
  }
});
