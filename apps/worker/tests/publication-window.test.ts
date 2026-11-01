import assert from "node:assert/strict";
import test from "node:test";
import { isEditorialPublicationHour } from "../src/content/publication-window";

test("06–23 publication window follows Paris including summer time", () => {
  assert.equal(isEditorialPublicationHour(new Date("2026-11-01T04:59:00Z")), false);
  assert.equal(isEditorialPublicationHour(new Date("2026-11-01T05:00:00Z")), true);
  assert.equal(isEditorialPublicationHour(new Date("2026-11-01T22:59:00Z")), true);
  assert.equal(isEditorialPublicationHour(new Date("2026-11-01T23:00:00Z")), false);
  assert.equal(isEditorialPublicationHour(new Date("2026-07-01T04:00:00Z")), true);
  assert.equal(isEditorialPublicationHour(new Date("2026-07-01T22:00:00Z")), false);
});
