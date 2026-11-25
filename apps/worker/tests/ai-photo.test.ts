import test from "node:test";
import assert from "node:assert/strict";
import { buildAiPhotoPrompt } from "../src/media/ai-photo";
import { isInternetPhoto } from "../src/media/photo-rights";
import { hasInternetPhotoSearch } from "../src/media/article-image-pipeline";

test("prompt IA : reprend l'image_prompt rédactionnel et interdit texte, logo et filigrane", () => {
  const prompt = buildAiPhotoPrompt({ title: "Titre", imagePrompt: "Port de Marseille au lever du jour" });
  assert.match(prompt, /Port de Marseille au lever du jour/);
  assert.match(prompt, /No text/);
  assert.match(prompt, /no watermark/);
  assert.doesNotMatch(prompt, /Titre/);
});

test("prompt IA : à défaut, titre et chapô", () => {
  const prompt = buildAiPhotoPrompt({ title: "La Seine en crue", excerpt: "Paris surveille le fleuve." });
  assert.match(prompt, /La Seine en crue\. Paris surveille le fleuve\./);
});

test("photo internet : fournisseurs de recherche web seulement, page source https", () => {
  assert.equal(isInternetPhoto({ provider: "google-cse", sourcePageUrl: "https://www.elysee.fr/a" }), true);
  assert.equal(isInternetPhoto({ provider: "google-cse", sourcePageUrl: "http://www.elysee.fr/a" }), false);
  assert.equal(isInternetPhoto({ provider: "openverse", sourcePageUrl: "https://openverse.org/a" }), false);
});

test("recherche internet configurée dès qu'un fournisseur a sa clé", () => {
  assert.equal(hasInternetPhotoSearch({}), false);
  assert.equal(hasInternetPhotoSearch({ SERPER_API_KEY: "k" }), true);
  assert.equal(hasInternetPhotoSearch({ GOOGLE_IMAGE_SEARCH_API_KEY: "k" }), false);
  assert.equal(hasInternetPhotoSearch({ GOOGLE_IMAGE_SEARCH_API_KEY: "k", GOOGLE_IMAGE_SEARCH_CX: "c" }), true);
});
