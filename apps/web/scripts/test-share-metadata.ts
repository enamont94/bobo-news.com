import assert from "node:assert/strict";
import test from "node:test";
import { buildArticleMetadata } from "../src/lib/article-seo";
import type { Article } from "../src/lib/types";

const base = { id: "1", slug: "incendie-mairie-limoges-1", title: "Incendie de la mairie de Limoges", excerpt: "La mairie a brûlé dans la nuit.", content: "x", category: "france", imageUrl: "https://media.example/photo.jpg", publishedAt: "2026-10-26T08:00:00.000Z" } as Article;

const images = (metadata: ReturnType<typeof buildArticleMetadata>) => (metadata.openGraph?.images as Array<{ url: string; width?: number; height?: number }>);

test("article : carte 1200×630 en premier, photo ensuite, URL canonique et carte X large", () => {
  const metadata = buildArticleMetadata(base);
  assert.equal(images(metadata)[0].url, "/partage/article/incendie-mairie-limoges-1");
  assert.equal(images(metadata)[0].width, 1200);
  assert.equal(images(metadata)[0].height, 630);
  assert.equal(images(metadata)[1].url, base.imageUrl);
  assert.equal(metadata.alternates?.canonical, "https://bobo-news.com/articles/incendie-mairie-limoges-1");
  assert.equal((metadata.twitter as { card?: string }).card, "summary_large_image");
  assert.equal(metadata.openGraph?.title, "Incendie de la mairie de Limoges – Bobo News");
});

test("article : champs SEO de l'administration prioritaires", () => {
  const metadata = buildArticleMetadata({ ...base, seoTitle: "Limoges : la mairie détruite par le feu", seoDescription: "Ce que l’on sait de l’incendie.", seoImageUrl: "https://media.example/share.jpg" });
  assert.equal(images(metadata)[0].url, "https://media.example/share.jpg");
  assert.equal(metadata.description, "Ce que l’on sait de l’incendie.");
  assert.equal(metadata.openGraph?.title, "Limoges : la mairie détruite par le feu – Bobo News");
});

test("deux articles n'ont jamais les mêmes métadonnées", () => {
  const other = buildArticleMetadata({ ...base, id: "2", slug: "autre-sujet-2", title: "Autre sujet", excerpt: "Autre résumé." });
  const first = buildArticleMetadata(base);
  assert.notEqual(other.openGraph?.title, first.openGraph?.title);
  assert.notEqual(images(other)[0].url, images(first)[0].url);
  assert.notEqual(other.alternates?.canonical, first.alternates?.canonical);
});
