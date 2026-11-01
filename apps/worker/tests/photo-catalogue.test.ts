import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { PHOTO_DUE_WHERE, PHOTO_PENDING_WHERE } from "../src/media/photo-automation";

test("catalogue upgrade includes old approved images and drafts, retries later, and terminates", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE articles (id TEXT, status TEXT, image_strategy TEXT, image_search_completed_at TEXT, updated_at TEXT)");
    const insert = db.prepare("INSERT INTO articles VALUES (?, ?, ?, ?, ?)");
    for (const [id, status, strategy] of [["legacy", "published", "v3"], ["draft", "draft", null], ["done", "published", "v4"], ["retry", "published", "v4-retry"], ["archived", "archived", null]]) {
      insert.run(id, status, strategy, new Date().toISOString(), new Date().toISOString());
    }
    assert.deepEqual(db.prepare(`SELECT id FROM articles WHERE ${PHOTO_DUE_WHERE} ORDER BY id`).all().map(row => row.id), ["draft", "legacy"]);
    assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM articles WHERE ${PHOTO_PENDING_WHERE}`).get()?.n, 3);
    db.exec("UPDATE articles SET image_search_completed_at = datetime('now', '-2 hours') WHERE id = 'retry'");
    assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM articles WHERE ${PHOTO_DUE_WHERE}`).get()?.n, 3);
  } finally { db.close(); }
});
