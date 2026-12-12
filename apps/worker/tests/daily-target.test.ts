import assert from "node:assert/strict";
import test from "node:test";
import { remainingDailyGenerations } from "../src/content/daily-target";

test("créneau ciblé : une rubrique en retard est rédigée même si d'autres rubriques ont beaucoup publié", () => {
  // Situation de production du 12/12 : 11 articles publiés, Science à 0, cible « +1 » par rubrique (7 au total).
  assert.equal(remainingDailyGenerations({ targetTotal: 7, publishedValidTotal: 11 }, true, 18), 7);
  // Plafond quotidien atteint : plus rien.
  assert.equal(remainingDailyGenerations({ targetTotal: 7, publishedValidTotal: 18 }, true, 18), 0);
  // Passage global inchangé.
  assert.equal(remainingDailyGenerations({ targetTotal: 15, publishedValidTotal: 11 }, false, 18), 4);
});
