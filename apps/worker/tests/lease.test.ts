import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { acquireLease, releaseLease } from "../src/ops/lease";

function d1(db: DatabaseSync) {
  return { prepare: (sql: string) => ({ bind: (...values: unknown[]) => ({ run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(values as never[])).changes) } }) }) }) } as unknown as D1Database;
}

test("verrou : exécution concurrente refusée, reprise après interruption ou libération", async () => {
  const raw = new DatabaseSync(":memory:");
  raw.exec("CREATE TABLE resilience_state (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT)");
  const db = d1(raw);
  const t0 = Date.parse("2026-12-12T10:00:00Z");
  assert.equal(await acquireLease(db, "sync", 600_000, t0), true);
  // Deuxième cron pendant le premier : refusé.
  assert.equal(await acquireLease(db, "sync", 600_000, t0 + 60_000), false);
  // Premier passage interrompu (jamais libéré) : repris après expiration.
  assert.equal(await acquireLease(db, "sync", 600_000, t0 + 601_000), true);
  await releaseLease(db, "sync");
  assert.equal(await acquireLease(db, "sync", 600_000, t0 + 602_000), true);
});
