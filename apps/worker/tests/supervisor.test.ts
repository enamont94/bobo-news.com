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

test("IA indisponible : 3 créneaux sur 4 échouent faute de moteur (panne du 13/12)", async () => {
  const { aiUnavailable } = await import("../src/supervisor");
  const failure = { published: 0, details: '{"notes":["France: Generation LLM impossible ... Workers AI : budget du jour atteint (606/30000 neurones) ; OpenRouter HTTP 401"]}' };
  const found = evaluateHealth({ ...healthy, recentSlots: [failure, failure, failure, { published: 0, details: null }] });
  assert.equal(found.find((item) => item.key === "AI_UNAVAILABLE")?.severity, "critical");
  // Un créneau publié récemment : pas de panne IA.
  assert.equal(aiUnavailable([{ published: 1, details: null }, failure, failure, failure]), false);
  // Créneaux sans sujet (pas d'erreur IA) : pas d'alerte IA.
  assert.equal(aiUnavailable([1, 2, 3, 4].map(() => ({ published: 0, details: '{"notes":["France: aucun sujet eligible"]}' }))), false);
});

test("retard sur l'objectif et absence de publication alors que des sujets frais existent", async () => {
  const { expectedByHour } = await import("../src/supervisor");
  assert.equal(expectedByHour(6), 0);
  assert.equal(expectedByHour(23), 18);
  const late = evaluateHealth({ ...healthy, publishedLast6h: 0, funnel: { ...healthy.funnel, drafts: 2 }, publishedToday: 0, parisHour: 17, freshSubjects: 50 });
  assert.ok(late.some((item) => item.key === "DAILY_TARGET_LATE"));
  assert.ok(late.some((item) => item.key === "NO_PUBLICATION_2H"));
  // Aucun sujet frais : on n'exige rien (pas d'actualité fabriquée pour tenir l'objectif).
  const empty = evaluateHealth({ ...healthy, publishedLast6h: 0, funnel: { ...healthy.funnel, drafts: 2 }, publishedToday: 0, parisHour: 17, freshSubjects: 0 });
  assert.equal(empty.some((item) => item.key === "DAILY_TARGET_LATE" || item.key === "NO_PUBLICATION_2H"), false);
  // Dans la trajectoire : pas d'alerte.
  assert.equal(evaluateHealth({ ...healthy, publishedToday: 10, parisHour: 17, freshSubjects: 50 }).length, 0);
});

test("sondes actives : fournisseurs IA, file morte, R2 et D1 (un HTTP 200 ne suffit pas)", () => {
  const up = { configured: true, available: true, state: "actif", lastStatus: null, lastError: null };
  const down = (provider: string, status: number) => ({ provider, configured: true, available: false, state: "désactivé temporairement", lastStatus: status, lastError: "x" });
  const partial = evaluateHealth({ ...healthy, providers: [{ provider: "workers-ai", ...up }, down("openrouter", 401), { provider: "gemini", configured: false, available: false, state: "non configuré", lastStatus: null, lastError: null }] });
  assert.equal(partial.find((item) => item.key === "AI_PROVIDER_DOWN")?.severity, "warning");
  assert.match(partial.find((item) => item.key === "AI_PROVIDER_DOWN")!.detail, /openrouter.*401/);
  const all = evaluateHealth({ ...healthy, providers: [down("workers-ai", 503), down("openrouter", 401)] });
  assert.equal(all.find((item) => item.key === "AI_ALL_PROVIDERS_DOWN")?.severity, "critical");
  const infra = evaluateHealth({ ...healthy, deadLetters: 7, r2Ok: false, d1Ok: false }).map((item) => item.key).sort();
  assert.deepEqual(infra, ["D1_DEGRADED", "QUEUE_DEAD_LETTERS", "R2_DOWN"]);
  assert.deepEqual(evaluateHealth({ ...healthy, deadLetters: 0, r2Ok: true, d1Ok: true, providers: [{ provider: "workers-ai", ...up }] }), []);
});
