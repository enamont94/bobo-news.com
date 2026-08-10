import assert from "node:assert/strict";
import test from "node:test";
import { appendExcludedTerms, buildApifyArticleQuery, cleanArticleTitleForImageSearch, generateImageSearchQuery } from "../src/media/image-query-generator.ts";

test("génère une requête visuelle courte pour une personne", () => {
  const plan = generateImageSearchQuery({ title: "Lionel Messi marque encore avec l'Inter Miami", category: "Sport" });
  assert.match(plan.primaryQuery, /Lionel Messi/);
  assert.ok(plan.primaryQuery.split(/\s+/).length <= 7);
  assert.equal(plan.subjectType, "person");
});

test("conserve le lieu pour une actualité locale", () => {
  const plan = generateImageSearchQuery({ title: "Une nouvelle médiathèque ouvre ses portes", summary: "La médiathèque a été inaugurée à Villejuif." });
  assert.match(plan.primaryQuery, /Villejuif/);
});

test("nettoie un titre éditorial sans reprendre la phrase SEO", () => {
  assert.equal(cleanArticleTitleForImageSearch("Tout ce qu'il faut savoir sur le nouveau projet de Tesla en Allemagne"), "sur le projet de Tesla en Allemagne");
});

test("ajoute des exclusions Google sans exposer d'URL distante", () => {
  assert.equal(appendExcludedTerms("SpaceX Starship Texas", ["logo", "meme"]), "SpaceX Starship Texas -logo -meme");
});

test("construit la recherche Apify depuis le titre complet de l'article", () => {
  const query = buildApifyArticleQuery("Budget 2026 : les premiers arbitrages se précisent à Bercy");
  assert.match(query, /Budget 2026/);
  assert.match(query, /arbitrages/);
  assert.match(query, /Bercy/);
  assert.match(query, /photo actualité/);
});
