import assert from "node:assert/strict";
import test from "node:test";
import { allowedByNow, isEditorialPublicationHour } from "../src/content/publication-window";

test("06–23 publication window follows Paris including summer time", () => {
  assert.equal(isEditorialPublicationHour(new Date("2026-11-01T04:59:00Z")), false);
  assert.equal(isEditorialPublicationHour(new Date("2026-11-01T05:00:00Z")), true);
  assert.equal(isEditorialPublicationHour(new Date("2026-11-01T22:59:00Z")), true);
  assert.equal(isEditorialPublicationHour(new Date("2026-11-01T23:00:00Z")), false);
  assert.equal(isEditorialPublicationHour(new Date("2026-07-01T04:00:00Z")), true);
  assert.equal(isEditorialPublicationHour(new Date("2026-07-01T22:00:00Z")), false);
});

test("les 18 articles sont étalés sur la journée : 2 la nuit, puis au fil des heures", async () => {
  const { expectedByHour } = await import("../src/supervisor");
  const at = (hour: number) => allowedByNow(expectedByHour(hour), 18);
  for (const hour of [0, 3, 6]) assert.equal(at(hour), 2, `${hour} h`);
  assert.ok(at(12) >= 6 && at(12) <= 9, String(at(12)));
  assert.ok(at(18) >= 12 && at(18) <= 15, String(at(18)));
  assert.equal(at(23), 18);
  for (let hour = 1; hour < 24; hour++) assert.ok(at(hour) >= at(hour - 1) && at(hour) <= 18);
});
