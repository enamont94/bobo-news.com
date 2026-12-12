import assert from "node:assert/strict";
import test from "node:test";
import { loadSearchIndex, readManifest, resetSearchIndexForTests, searchIndexEntries, segmentOf, toSearchEntry, updateSearchIndex } from "../src/cache/search-index";

function bucket() {
  const objects = new Map<string, string>();
  return {
    objects,
    r2: {
      async put(key: string, body: string) { objects.set(key, body); },
      async get(key: string) { const body = objects.get(key); return body === undefined ? null : { text: async () => body }; },
    } as unknown as R2Bucket,
  };
}

const item = (slug: string, title: string, extra: Record<string, unknown> = {}) => ({ slug, title, excerpt: "x".repeat(900), category: "France", tags: [], published_at: "2026-01-01T00:00:00Z", ...extra });

test("segments : brouillons par tranche d'identifiants, articles par hachage", () => {
  assert.equal(segmentOf("article_drafts", "1499"), "d2");
  assert.equal(segmentOf("article_drafts", "1500"), "d3");
  assert.match(segmentOf("articles", "abc-uuid"), /^a[0-7]$/);
});

test("entrée compacte : chapô tronqué, textes longs retirés", () => {
  const entry = toSearchEntry("article_drafts", "1", { ...item("a", "Titre"), content_html: "y".repeat(5000) }, 1);
  assert.equal((entry.item.excerpt as string).length, 400);
  assert.equal(entry.item.content_html, undefined);
});

test("index : construction, mise à jour partielle, suppression, recherche sur les anciens articles", async () => {
  resetSearchIndexForTests();
  const { r2, objects } = bucket();
  await updateSearchIndex(r2, [
    toSearchEntry("article_drafts", "12", item("vieux-sujet", "Réforme des retraites en 2024"), 1),
    toSearchEntry("article_drafts", "9001", item("recent", "Budget 2027"), 3),
    toSearchEntry("article_drafts", "9002", item("doublon", "Retraites : version brouillon"), 2),
  ], []);
  await updateSearchIndex(r2, [toSearchEntry("articles", "u-1", item("doublon", "Retraites : version publiée"), 2)], [], { complete: true });
  const manifest = await readManifest(r2);
  assert.equal(manifest.complete, true);
  assert.equal(manifest.entries, 4);
  assert.equal(objects.size, 1 + manifest.segments.length);
  let index = await loadSearchIndex(r2);
  assert.deepEqual(searchIndexEntries(index!.entries, "retraites", 10).map((x) => x.title).sort(), ["Retraites : version publiée", "Réforme des retraites en 2024"]);
  // Article dépublié : retiré de son seul segment.
  await updateSearchIndex(r2, [], [{ tbl: "article_drafts", id: "12" }]);
  index = await loadSearchIndex(r2);
  assert.deepEqual(searchIndexEntries(index!.entries, "retraites", 10).map((x) => x.slug), ["doublon"]);
  assert.equal((await readManifest(r2)).entries, 3);
});
