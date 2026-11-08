import assert from "node:assert/strict";
import test from "node:test";
import { normalizePhotoCredit, publicationDates } from "../src/content/publication-input";

test("programmation : normalise les fuseaux et refuse le passé ou date invalide", () => {
  const now = Date.parse("2026-11-08T12:00:00Z");
  assert.equal(publicationDates("scheduled", null, "2026-11-08T15:00:00+01:00", now).scheduledAt, "2026-11-08T14:00:00.000Z");
  for (const value of [null, "invalide", "2026-11-08T11:00:00Z"]) assert.throws(() => publicationDates("scheduled", null, value, now));
  assert.throws(() => publicationDates("published", "2099-01-01", null, now));
  assert.equal(publicationDates("published", "2026-11-08 11:00:00", null, now).publishedAt, "2026-11-08T11:00:00.000Z");
  assert.equal(publicationDates("draft", null, "2099-01-01", now).scheduledAt, null);
});
test("crédit par défaut sans écraser les auteurs", () => {
  assert.equal(normalizePhotoCredit("Photo DR"), "© BoboNews / BoboProd");
  assert.equal(normalizePhotoCredit("Alice / CC BY"), "Alice / CC BY");
});
