import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSearchText, searchCatalogItems } from "../src/cache/catalog-search";

const items = [
  { title: "Élections municipales : le débat s'intensifie", excerpt: "À Paris, les candidats…", category: "Politique", tags: ["élections"], published_at: "2026-12-10T08:00:00Z" },
  { title: "Le PSG s'impose", excerpt: "Victoire à Lyon", category: "Sport", tags: [], published_at: "2026-12-11T08:00:00Z" },
  { title: "Budget : les élections pèsent", excerpt: "Analyse", category: "France", tags: [], published_at: "2026-12-11T09:00:00Z" },
];

test("recherche insensible aux accents et à la casse", () => {
  assert.equal(normalizeSearchText("Élections À"), "elections a");
  assert.deepEqual(searchCatalogItems(items, "elections", 10).map((x) => x.category), ["France", "Politique"]); // même score : le plus récent d'abord
});

test("tous les mots doivent figurer ; titre exact en tête ; limite", () => {
  assert.deepEqual(searchCatalogItems(items, "psg lyon", 10).map((x) => x.category), ["Sport"]);
  assert.deepEqual(searchCatalogItems(items, "psg marseille", 10), []);
  assert.equal(searchCatalogItems(items, "elections", 1).length, 1);
  assert.deepEqual(searchCatalogItems(items, "a", 10), []);
});
