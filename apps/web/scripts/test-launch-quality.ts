import assert from "node:assert/strict";
import test from "node:test";
import { imageQualityWarnings, photoCredit } from "../src/lib/media-quality";
import { diverseRecentArticles, editorialSlots } from "../src/lib/editorial-feed";
import { isArticleVisible } from "../src/lib/editorial-rules";
import { buildArticleMetadata } from "../src/lib/article-seo";
import type { Article } from "../src/lib/types";

test("qualité : seuil 800 px, paysage 16:9 et 3:2, carré et fichier illisible", () => {
  assert.deepEqual(imageQualityWarnings(1200, 675), []);
  assert.deepEqual(imageQualityWarnings(900, 600), []);
  assert.equal(imageQualityWarnings(640, 360).length, 1);
  assert.equal(imageQualityWarnings(1200, 1200).length, 1);
  assert.equal(imageQualityWarnings(0, 0).length, 1);
  assert.equal(imageQualityWarnings(800, 450).length, 0);
});
test("crédits : défaut, DR ancien, auteur conservé", () => {
  assert.equal(photoCredit(""), "© BoboNews / BoboProd");
  assert.equal(photoCredit("Photo DR"), photoCredit());
  assert.equal(photoCredit("Photo DR / example.fr"), "Source : example.fr");
  assert.equal(photoCredit("Alice / CC BY 4.0"), "Alice / CC BY 4.0");
});
test("fil : pas de futures, diversité stable sans perte ni doublon", () => {
  const now = Date.parse("2026-11-08T20:00:00Z");
  const items = ["sport", "sport", "sport", "culture", "tech"].map((category, i) => ({ id: String(i), category, publishedAt: new Date(now - i * 1000).toISOString() }));
  const result = diverseRecentArticles([...items, { id: "future", category: "tech", publishedAt: "2099-01-01" }], 20, now);
  assert.deepEqual(result.map((item) => item.category), ["sport", "culture", "sport", "tech", "sport"]);
  assert.equal(new Set(result.map((item) => item.id)).size, items.length);
  assert.equal(isArticleVisible({ status: "published", publishedAt: "2099-01-01" }), false);
  assert.equal(isArticleVisible({ status: "published", publishedAt: "bad" }), false);
  assert.equal(isArticleVisible({ status: "published", publishedAt: "2020-01-01" }), true);
});
test("calendrier : statut publié seul, créneaux Paris et retard", () => {
  const now = Date.parse("2026-11-08T20:30:00Z");
  const slots = editorialSlots([{ status: "published", publishedAt: "2026-11-08T18:10:00Z" }, { status: "draft", publishedAt: "2026-11-08T17:10:00Z" }], now);
  assert.equal(slots.length, 24);
  assert.equal(slots.find((slot) => slot.time === Date.parse("2026-11-08T18:00:00Z"))?.count, 1);
  assert.equal(slots.find((slot) => slot.time === Date.parse("2026-11-08T16:00:00Z"))?.overdue, true);
  assert.equal(slots.at(-1)?.overdue, false);
});
test("Open Graph : photo absolue, titres et descriptions propres, secours par article", () => {
  const article = { slug: "test", title: "Titre", excerpt: "Description", category: "france", imageUrl: "/media/hd.webp" } as Article;
  const metadata = buildArticleMetadata(article);
  const images = metadata.openGraph?.images as Array<{ url: string }>;
  assert.equal(images[0].url, "https://bobo-news.com/media/hd.webp");
  assert.equal(metadata.openGraph?.description, "Description");
  const fallback = buildArticleMetadata({ ...article, imageUrl: undefined }).openGraph?.images as Array<{ url: string }>;
  assert.equal(fallback[0].url, "https://bobo-news.com/partage/article/test");
});
