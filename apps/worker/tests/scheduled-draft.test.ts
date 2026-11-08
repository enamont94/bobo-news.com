import assert from "node:assert/strict";
import test from "node:test";
import worker from "../src/index";

test("API : un brouillon programmé rejoint la table du cron et conserve sa référence média", async () => {
  const writes: Array<{ sql: string; values: unknown[] }> = [];
  const draft = { id: 42, title: "Un titre de reportage", slug: "reportage-test", excerpt: "Résumé", content: "Texte de reportage. ".repeat(400), category: "france", status: "draft", image_url: "/media/test.webp", image_alt: "Reportage", image_credit: "Alice", image_kind: "specific", quality_score: 90 };
  const db = {
    prepare(sql: string) {
      const statement = {
        sql, values: [] as unknown[],
        bind(...values: unknown[]) { this.values = values; return this; },
        async all() { return { results: [] }; },
        async first() { return sql.includes("SELECT * FROM article_drafts WHERE id") ? draft : null; },
        async run() { writes.push({ sql, values: this.values }); return { success: true }; },
      };
      return statement;
    },
    async batch(statements: Array<{ run: () => Promise<unknown> }>) { return Promise.all(statements.map((statement) => statement.run())); },
  };
  const response = await worker.fetch(new Request("https://worker.test/articles/42", {
    method: "PATCH", headers: { authorization: "Bearer test-secret", "content-type": "application/json" },
    body: JSON.stringify({ status: "scheduled", scheduledAt: "2099-01-01T08:00:00Z", sourceUrl: "https://example.org/reportage" }),
  }), { DB: db, ADMIN_SECRET: "test-secret" } as never);
  assert.equal(response.status, 200, await response.clone().text());
  const article = (await response.json() as { article: { status: string; scheduled_at: string } }).article;
  assert.equal(article.status, "scheduled");
  assert.equal(article.scheduled_at, "2099-01-01T08:00:00.000Z");
  assert.ok(writes.some((write) => /INSERT INTO articles\s*\(/.test(write.sql)));
  assert.ok(writes.some((write) => write.sql.includes("UPDATE articles SET featured_image_media_id =") && write.values.includes("42")));
  assert.ok(writes.some((write) => write.sql.includes("UPDATE article_drafts SET status = 'archived'")));
});
