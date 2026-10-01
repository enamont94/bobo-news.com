import assert from "node:assert/strict";
import { hasEditorialImage } from "../src/lib/article-image";
import { buildArticleJsonLd, buildArticleMetadata } from "../src/lib/article-seo";
import type { Article } from "../src/lib/types";

const base: Article = {
  id: "1907",
  slug: "securite-transfrontaliere-arrestation-du-commandement-de-l-attaque-de-kafolo-en-cote-d-ivoire-3778",
  title: "Arrestation à Kafolo",
  excerpt: "Une arrestation en Côte d’Ivoire.",
  content: "Contenu de vérification.",
  category: "international",
  readingTime: 1,
  status: "published",
  imageUrl: "/media/articles/1907/cover-c3d3c5941cef07ef.webp",
  imageKind: "specific",
};

assert.equal(hasEditorialImage(base), false, "Le logo SCI confirmé ne doit pas être rendu comme photo");
assert.equal(buildArticleMetadata(base).openGraph?.images, undefined);
assert.equal(buildArticleJsonLd(base).image, undefined);
assert.equal(hasEditorialImage({ imageUrl: undefined }), false);
assert.equal(hasEditorialImage({ imageUrl: "/media/articles/2/real-photo.webp", imageKind: "specific" }), true);
assert.equal(hasEditorialImage({ imageUrl: "/media/articles/2/fallback.webp", imageKind: "fallback" }), false);
console.log("Article image presentation tests passed.");
