import test from "node:test";
import assert from "node:assert/strict";
import { FAITS, SAINTS } from "../src/config/ephemeride";
import { easterSunday, getEphemeride } from "../src/lib/ephemeride";

const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

test("un saint et un fait historique pour chaque jour de l'année", () => {
  DAYS.forEach((count, month) => {
    assert.equal(SAINTS[month].length, count, `saints du mois ${month + 1}`);
    assert.equal(FAITS[month].length, count, `faits du mois ${month + 1}`);
  });
});

test("date de Pâques", () => {
  assert.equal(new Date(easterSunday(2024)).toISOString().slice(0, 10), "2024-03-31");
  assert.equal(new Date(easterSunday(2026)).toISOString().slice(0, 10), "2026-04-05");
  assert.equal(new Date(easterSunday(2027)).toISOString().slice(0, 10), "2027-03-28");
});

test("éphéméride calculée à l'heure de Paris", () => {
  // 23 h 30 UTC le 16 mars = 17 mars à Paris
  const e = getEphemeride(new Date("2026-03-16T23:30:00Z"));
  assert.equal(e.dateLabel, "mardi 17 mars 2026");
  assert.equal(e.saint, "Patrice");
  assert.ok(e.celebrations.includes("Saint-Patrick, fête nationale irlandaise"));
  assert.equal(e.dayOfYear, 76);
});

test("fêtes mobiles", () => {
  assert.ok(getEphemeride(new Date("2026-04-05T10:00:00Z")).celebrations.includes("Pâques"));
  assert.ok(getEphemeride(new Date("2026-05-31T10:00:00Z")).celebrations.includes("Fête des mères"));
  assert.ok(getEphemeride(new Date("2026-06-21T10:00:00Z")).celebrations.includes("Fête des pères"));
});

test("fait av. J.-C.", () => {
  const e = getEphemeride(new Date("2026-03-15T10:00:00Z"));
  assert.equal(e.fact.yearLabel, "44 av. J.-C.");
  assert.equal(e.fact.yearsAgo, 2069);
});
