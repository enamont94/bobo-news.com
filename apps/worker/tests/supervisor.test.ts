import test from "node:test";
import assert from "node:assert/strict";
import { decideNotification, evaluateHealth, MAX_NOTIFY_ATTEMPTS, type HealthSnapshot } from "../src/supervisor";

const now = Date.parse("2026-11-14T12:00:00Z");
const healthy: HealthSnapshot = {
  now, lastRunAt: "2026-11-14 11:35:00", lastRunStatus: "completed", rawItemsLast6h: 40, publishedLast6h: 3, inPublicationWindow: true,
  funnel: { drafts: 20, published: 3, rejected: 1, rawItems: 352, blockers: [] },
};

test("aucune alerte quand tout va bien", () => {
  assert.deepEqual(evaluateHealth(healthy), []);
});

test("backlog bloqué : brouillons sans publication déclenchent une alerte critique avec causes", () => {
  const found = evaluateHealth({ ...healthy, publishedLast6h: 0, funnel: { drafts: 34, published: 0, rejected: 0, rawItems: 352, blockers: [{ code: "PHOTO_RIGHTS_OR_HD_UNVERIFIED", label: "Image sans droits vérifiés ou hors HD", count: 34 }] } });
  const backlog = found.find((item) => item.key === "BACKLOG_BLOCKED");
  assert.equal(backlog?.severity, "critical");
  assert.match(backlog!.detail, /Image sans droits vérifiés ou hors HD : 34/);
  assert.ok(found.some((item) => item.key === "NO_VALID_IMAGES"));
});

test("panne RSS et pipeline arrêté", () => {
  const found = evaluateHealth({ ...healthy, rawItemsLast6h: 0, lastRunAt: "2026-11-14 08:00:00" });
  assert.deepEqual(found.map((item) => item.key).sort(), ["PIPELINE_STOPPED", "RSS_DOWN"]);
  assert.ok(evaluateHealth({ ...healthy, lastRunAt: null }).some((item) => item.key === "PIPELINE_STOPPED"));
});

test("hors créneau de publication : pas d'alerte de backlog", () => {
  assert.equal(evaluateHealth({ ...healthy, inPublicationWindow: false, publishedLast6h: 0 }).length, 0);
});

test("notifications : délai entre deux envois, essais bornés, escalade après 2 h", () => {
  const base = { severity: "critical" as const, escalated_at: null, first_seen: "2026-11-14T11:30:00Z" };
  assert.equal(decideNotification({ ...base, notified_at: null, notify_attempts: 0 }, now).notify, true);
  assert.equal(decideNotification({ ...base, notified_at: "2026-11-14T11:00:00Z", notify_attempts: 0 }, now).notify, false);
  assert.equal(decideNotification({ ...base, notified_at: null, notify_attempts: MAX_NOTIFY_ATTEMPTS }, now).notify, false);
  const old = decideNotification({ ...base, first_seen: "2026-11-14T09:00:00Z", notified_at: "2026-11-14T11:00:00Z", notify_attempts: 0 }, now);
  assert.equal(old.escalate, true);
  assert.equal(old.notify, true);
});
