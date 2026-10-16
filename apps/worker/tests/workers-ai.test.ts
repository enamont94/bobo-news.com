import assert from "node:assert/strict";
import test from "node:test";
import { canSpendNeurons, editorialReserve, neuronCost, responseText, tierForStage } from "../src/content/workers-ai";

test("le cout en neurones suit le tarif publie (mesure reelle : 52 + 480 tokens = 25,9)", () => {
  assert.equal(Math.round(neuronCost("@cf/mistralai/mistral-small-3.1-24b-instruct", 52, 480) * 10) / 10, 25.9);
});

test("la redaction peut utiliser toute l'allocation, marge de securite comprise", () => {
  assert.equal(canSpendNeurons(9_000, 300, "write"), true);
  assert.equal(canSpendNeurons(9_500, 300, "write"), false);
});

test("l'assistant laisse de quoi publier les articles restants du jour", () => {
  const morning = new Date("2026-10-16T02:00:00Z");
  const night = new Date("2026-10-16T23:00:00Z");
  assert.equal(editorialReserve(morning), 22 * 380);
  assert.equal(canSpendNeurons(2_000, 20, "assist", 10_000, morning), false);
  assert.equal(canSpendNeurons(500, 20, "assist", 10_000, morning), true);
  assert.equal(canSpendNeurons(8_000, 20, "assist", 10_000, night), true);
});

test("niveau de modele selon l'etape", () => {
  assert.equal(tierForStage("editorial_review"), "review");
  assert.equal(tierForStage("article_question"), "assist");
  assert.equal(tierForStage("openrouter_generation"), "write");
});

test("lecture du texte quel que soit le format de reponse", () => {
  assert.equal(responseText({ response: "Bonjour" }), "Bonjour");
  assert.equal(responseText({ choices: [{ message: { content: "Salut" } }] }), "Salut");
  assert.equal(responseText({ response: { title: "T" } }), '{"title":"T"}');
  assert.equal(responseText(null), "");
});
