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

test("statut depuis le journal", async () => {
  const { statusFromLogs } = await import("../src/office");
  const now = Date.parse("2026-10-31T10:00:00Z");
  assert.equal(statusFromLogs([], now), null);
  assert.equal(statusFromLogs([{ level: "error", created_at: "2026-10-31T09:00:00.000Z" }], now), "erreur");
  assert.equal(statusFromLogs([{ level: "error", created_at: "2026-10-31T05:00:00.000Z" }], now), "attente", "erreur ancienne");
  assert.equal(statusFromLogs([{ level: "success", created_at: "2026-10-31 09:30:00" }], now), "actif");
  assert.equal(statusFromLogs([{ level: "info", created_at: "2026-10-31T06:00:00.000Z" }], now), "attente");
});

test("journal : écriture tolérante et libellés de partage", async () => {
  const { clip, describeShare, logAgent } = await import("../src/agent-logs");
  assert.equal(clip("  a   b  ", 10), "a b");
  assert.equal(clip("x".repeat(20), 5), "xxxx…");
  assert.equal(describeShare("whatsapp", "/articles/a").action, "Partage sur WhatsApp : /articles/a");
  assert.equal(describeShare("copy", "/articles/a").action, "Lien copié : /articles/a");
  const failingDb = { prepare() { throw new Error("base indisponible"); } } as unknown as D1Database;
  await logAgent({ DB: failingDb }, "veille", "info", "test"); // ne doit pas lever
});
