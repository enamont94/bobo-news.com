import assert from "node:assert/strict";
import test from "node:test";
import { rankModels, scoreModel, type ModelStats } from "../src/content/model-router";

const stats = (model: string, success: number, failure: number, lastFailures = 0): ModelStats => ({ model, success, failure, lastFailures, avgSuccessMs: 40_000 });

test("un modèle qui échoue passe derrière un modèle fiable ou jamais essayé", () => {
  const history = new Map([
    ["a:free", stats("a:free", 0, 4, 4)],
    ["b:free", stats("b:free", 5, 1)],
  ]);
  const ranked = rankModels(["a:free"], ["b:free", "c:free"], history, 3);
  assert.equal(ranked[0], "b:free");
  assert.equal(ranked[1], "c:free");
  assert.equal(ranked[2], "a:free");
});

test("à historique égal, le modèle configuré reste prioritaire", () => {
  assert.deepEqual(rankModels(["x:free"], ["y:free"], new Map(), 2), ["x:free", "y:free"]);
  assert.ok(scoreModel(undefined, true) > scoreModel(undefined, false));
});
