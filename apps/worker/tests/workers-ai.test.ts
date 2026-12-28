import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { canSpendNeurons, maintenanceAllowed, writingReserve, editorialReserve, isQuotaError, neuronCost, neuronsUsedToday, recordNeurons, responseText, tierForStage } from "../src/content/workers-ai";

/** D1 minimal adossé à SQLite en mémoire (prepare/bind/run/first). */
function sqliteD1(db: DatabaseSync) {
  const statement = (sql: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => statement(sql, next),
    run: async () => { db.prepare(sql).run(...(values as never[])); return { meta: {} }; },
    first: async () => db.prepare(sql).get(...(values as never[])) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...(values as never[])) }),
  });
  return { prepare: (sql: string) => statement(sql) } as unknown as D1Database;
}

test("seul un refus explicite d'allocation est un quota (cause de l'arrêt du 13/12)", () => {
  assert.equal(isQuotaError("4006: you have used up your daily free allocation of 10,000 neurons"), true);
  // Erreurs transitoires ou de requête : on change de modèle, on ne suspend pas la rédaction.
  assert.equal(isQuotaError("3040: Capacity temporarily exceeded, please try again."), false);
  assert.equal(isQuotaError("context window exceeded: max tokens 32000"), false);
  assert.equal(isQuotaError("Workers AI : delai depasse"), false);
  assert.equal(isQuotaError("AiError: 5007: No such model"), false);
});

test("un refus d'allocation ne suspend Workers AI que 30 minutes, pas toute la journée", async () => {
  const raw = new DatabaseSync(":memory:");
  const db = sqliteD1(raw);
  await recordNeurons(db, "openrouter_generation", 606, true);
  assert.deepEqual(await neuronsUsedToday(db), { used: 606, exhausted: false });
  await recordNeurons(db, "openrouter_generation", 0, false, true);
  assert.equal((await neuronsUsedToday(db)).exhausted, true);
  // Refus vieux de 31 minutes : expiré.
  raw.exec("UPDATE workers_ai_usage SET exhausted_at = datetime('now','-31 minutes')");
  assert.equal((await neuronsUsedToday(db)).exhausted, false);
  // Ancien drapeau sans horodatage (bases antérieures) : ignoré.
  raw.exec("UPDATE workers_ai_usage SET exhausted_at = NULL, exhausted = 1");
  assert.deepEqual(await neuronsUsedToday(db), { used: 606, exhausted: false });
});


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
  assert.equal(editorialReserve(morning), 22 * 300);
  assert.equal(canSpendNeurons(3_200, 20, "assist", 10_000, morning), false);
  assert.equal(canSpendNeurons(500, 20, "assist", 10_000, morning), true);
  assert.equal(canSpendNeurons(8_000, 20, "assist", 10_000, night), true);
});

test("les images laissent toujours la part de la rédaction, et l'entretien suit le rythme du jour", () => {
  const at = (hour: number) => new Date(Date.UTC(2026, 11, 28, hour));
  assert.equal(writingReserve(100_000, at(0)), 18_000);
  assert.equal(writingReserve(100_000, at(12)), 9_000);
  assert.equal(writingReserve(10_000, at(0)), 3_000, "petit plafond : 30 % au plus");
  // Situation du 28/12 à 6 h : les images s'arrêtent, la rédaction continue.
  assert.equal(canSpendNeurons(90_000, 150, "image", 100_900, at(5)), false);
  assert.equal(canSpendNeurons(90_000, 300, "write", 100_900, at(5)), true);
  assert.equal(canSpendNeurons(60_000, 150, "image", 100_900, at(5)), true);
  assert.equal(maintenanceAllowed(2_000, 100_900, at(0)), true);
  assert.equal(maintenanceAllowed(40_000, 100_900, at(5)), false);
  assert.equal(maintenanceAllowed(40_000, 100_900, at(16)), true);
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
