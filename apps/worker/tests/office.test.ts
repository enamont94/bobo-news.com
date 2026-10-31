import assert from "node:assert/strict";
import test from "node:test";
import { statusFrom, toIso } from "../src/office";

test("dates D1 converties en ISO UTC", () => {
  assert.equal(toIso("2026-10-31 08:00:00"), "2026-10-31T08:00:00.000Z");
  assert.equal(toIso(null), null);
  assert.equal(toIso("pas une date"), null);
});

test("statut : erreur > actif (moins de 2 h) > attente", () => {
  const now = Date.parse("2026-10-31T10:00:00Z");
  assert.equal(statusFrom("2026-10-31T09:00:00.000Z", false, now), "actif");
  assert.equal(statusFrom("2026-10-31T07:00:00.000Z", false, now), "attente");
  assert.equal(statusFrom(null, false, now), "attente");
  assert.equal(statusFrom("2026-10-31T09:59:00.000Z", true, now), "erreur");
});
