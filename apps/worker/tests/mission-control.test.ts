import assert from "node:assert/strict";
import test from "node:test";
import { cacheStats, cronStates, featureBreakdown, pipelineStats, projectDaily } from "../src/ops/mission-control";

const day = "2026-12-12";
const rows = [
  { day, feature: "pipeline", rows_read: 1200, calls: 40 },
  { day, feature: "cache:memory", rows_read: 0, calls: 90 },
  { day, feature: "cache:live", rows_read: 0, calls: 10 },
  { day, feature: "evt:published", rows_read: 0, calls: 7 },
  { day, feature: "evt:collected", rows_read: 0, calls: 140 },
  { day, feature: "evt:image_external", rows_read: 0, calls: 6 },
  { day, feature: "evt:image_editorial", rows_read: 0, calls: 1 },
  { day, feature: "evt:image_error", rows_read: 0, calls: 1 },
];

test("projection : rythme depuis minuit, au moins 30 min de recul", () => {
  assert.equal(projectDaily(100_000, new Date("2026-12-12T06:00:00Z")), 400_000);
  assert.equal(projectDaily(1_000, new Date("2026-12-12T00:01:00Z")), 48_000);
});

test("fonctionnalités : compteurs cache et événements exclus ; cache 90 % HIT", () => {
  assert.deepEqual(featureBreakdown(rows, day).map((f) => f.key), ["pipeline"]);
  const cache = cacheStats(rows, day);
  assert.equal(cache.hitRate, 90);
  assert.equal(cache.avoidedRequests, 90);
});

test("pipeline : collectés, publiés, taux de réussite des images", () => {
  const stats = pipelineStats(rows, day);
  assert.equal(stats.collected, 140);
  assert.equal(stats.published, 7);
  assert.equal(stats.images.total, 8);
  assert.equal(stats.images.photoRate, 75);
  assert.equal(stats.images.successRate, 87.5);
});

test("CRON : sain si passé il y a deux périodes et cinq minutes sans erreur", () => {
  const now = Date.parse("2026-12-12T10:40:00Z");
  const states = cronStates({ "cron:4-59/15 * * * *": JSON.stringify({ at: "2026-12-12T10:35:10Z", outcome: "ok", level: "ok" }), "cron:*/5 * * * *": JSON.stringify({ at: "2026-12-12T07:05:00Z", outcome: "ok" }) }, now);
  assert.equal(states.find((s) => s.cron === "4-59/15 * * * *")?.healthy, true);
  assert.equal(states.find((s) => s.cron === "*/5 * * * *")?.healthy, false);
  assert.equal(states.find((s) => s.cron === "2-59/10 * * * *")?.healthy, false);
});
