import assert from "node:assert/strict";
import test from "node:test";
import { assessAutomaticImage, isKnownMisleadingImageUrl } from "../src/media/image-policy.ts";
import type { ImageCandidate } from "../src/media/media-types.ts";

const candidate: ImageCandidate = {
  title: "Abidjan commandant Kouadio devant le tribunal",
  imageUrl: "https://upload.wikimedia.org/example.jpg",
  thumbnailUrl: "https://upload.wikimedia.org/example.jpg",
  sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Example.jpg",
  sourceDomain: "commons.wikimedia.org",
  sourceName: "Wikimedia Commons",
  width: 1400,
  height: 900,
  provider: "wikimedia-commons",
  providerPosition: 1,
  credit: "Photographe / CC BY-SA 4.0",
  license: "CC BY-SA 4.0",
};

const title = "Le commandant Kouadio arrêté à Abidjan";

test("accepte une photographie créditée, sous licence libre et liée au sujet", () => {
  assert.equal(assessAutomaticImage(candidate, title).allowed, true);
});

test("refuse les résultats sans droits documentés, même très pertinents", () => {
  assert.equal(assessAutomaticImage({ ...candidate, provider: "apify", license: undefined }, title).reason, "RIGHTS_UNVERIFIED");
  assert.equal(assessAutomaticImage({ ...candidate, license: "CC BY-NC 4.0" }, title).reason, "RIGHTS_UNVERIFIED");
});

test("refuse les logos et les images de catégorie sans lien avec les noms", () => {
  assert.equal(assessAutomaticImage({ ...candidate, imageUrl: "https://example.org/logo-sci.png" }, title).reason, "NON_EDITORIAL_IMAGE");
  assert.equal(assessAutomaticImage({ ...candidate, title: "Drapeau de la Côte d'Ivoire" }, title).reason, "SUBJECT_UNVERIFIED");
});

test("refuse une photo trop petite ou sans page de provenance", () => {
  assert.equal(assessAutomaticImage({ ...candidate, width: 300 }, title).reason, "LOW_RESOLUTION");
  assert.equal(assessAutomaticImage({ ...candidate, sourcePageUrl: candidate.imageUrl }, title).reason, "SOURCE_PAGE_MISSING");
});

test("reconnaît précisément le logo SCI publié sur l'article de Kafolo", () => {
  const badUrl = "/media/articles/1907/cover-c3d3c5941cef07ef.webp";
  assert.equal(isKnownMisleadingImageUrl(badUrl), true);
  assert.equal(isKnownMisleadingImageUrl(`https://bobo-news.com${badUrl}?v=2`), true);
  assert.equal(isKnownMisleadingImageUrl("/media/articles/1907/cover-other.webp"), false);
  assert.equal(assessAutomaticImage({ ...candidate, imageUrl: `https://bobo-news.com${badUrl}` }, title).reason, "KNOWN_MISLEADING_ASSET");
});
