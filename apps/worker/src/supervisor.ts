import type { D1Database } from "@cloudflare/workers-types";
import { ensureIllustrationSchema } from "./media/illustration/store";
import { computeFunnel, type Funnel } from "./content/publication-funnel";

/**
 * Superviseur indépendant de la rédaction automatisée.
 *
 * - Il ne dépend que de la base : il tourne même si la collecte, la rédaction
 *   ou la publication plantent (appel séparé dans scheduled()).
 * - Il juge le SUCCÈS MÉTIER (articles réellement publiés), pas seulement
 *   l'état « actif » des agents.
 * - Chaque incident est dédupliqué par clé, journalisé, notifié par e-mail
 *   avec un nombre d'essais borné, puis escaladé s'il dure.
 * - Il écrit un battement de cœur lu par /health/supervisor, qu'un moniteur
 *   externe peut surveiller : c'est la seule alerte possible si le Worker
 *   entier est arrêté.
 */

export type Severity = "warning" | "critical";
export type IncidentKey = "PIPELINE_STOPPED" | "LAST_RUN_FAILED" | "RSS_DOWN" | "BACKLOG_BLOCKED" | "NO_VALID_IMAGES" | "NOTIFICATION_FAILED" | "AI_UNAVAILABLE" | "DAILY_TARGET_LATE" | "NO_PUBLICATION_2H" | "AI_ALL_PROVIDERS_DOWN" | "AI_PROVIDER_DOWN" | "QUEUE_DEAD_LETTERS" | "R2_DOWN" | "D1_DEGRADED";

export type Detected = { key: IncidentKey; severity: Severity; title: string; detail: string };

export type HealthSnapshot = {
  now: number;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  rawItemsLast6h: number;
  publishedLast6h: number;
  inPublicationWindow: boolean;
  funnel: Pick<Funnel, "drafts" | "published" | "rejected" | "blockers" | "rawItems" | "queryError">;
  /** Notes des derniers créneaux de rédaction/publication (plus récent d'abord). */
  recentSlots?: Array<{ details: string | null; published: number }>;
  /** Publications du jour civil de Paris et heure de Paris (0-23). */
  publishedToday?: number;
  parisHour?: number;
  /** Sujets RSS datés des dernières 24 h encore disponibles. */
  freshSubjects?: number;
  /** Sondes actives (fournies par le Worker). */
  providers?: Array<{ provider: string; configured: boolean; available: boolean; state: string; lastStatus: number | null; lastError: string | null }>;
  deadLetters?: number | null;
  r2Ok?: boolean | null;
  d1Ok?: boolean | null;
};

export const DEAD_LETTER_ALERT = 5;

/** Objectif quotidien du journal (jour civil de Paris). */
export const DAILY_TARGET = 18;
/** Retard toléré sur la trajectoire linéaire de l'objectif avant alerte. */
export const TARGET_LAG_TOLERANCE = 4;
const AI_FAILURE = /Generation LLM impossible|IA gratuite indisponible|budget du jour atteint|Aucun moteur IA|OpenRouter HTTP 40[123]/i;

/** Le fournisseur IA est-il en cause dans la plupart des derniers créneaux ? (fonction pure) */
export function aiUnavailable(slots: Array<{ details: string | null; published: number }> = []) {
  const recent = slots.slice(0, 4);
  if (recent.length < 3 || recent.some((slot) => slot.published > 0)) return false;
  return recent.filter((slot) => AI_FAILURE.test(slot.details ?? "")).length >= 3;
}

/** Publications attendues à cette heure sur une trajectoire linéaire de 7 h à 23 h (Paris). */
export function expectedByHour(hour: number) {
  if (hour < 7) return 0;
  return Math.min(DAILY_TARGET, Math.round(DAILY_TARGET * (hour - 6) / 17));
}

export const PIPELINE_STALE_MINUTES = 90;
export const BACKLOG_MIN_DRAFTS = 5;
export const NOTIFY_COOLDOWN_HOURS = 6;
export const MAX_NOTIFY_ATTEMPTS = 3;
export const ESCALATE_AFTER_HOURS = 2;
export const HEARTBEAT_STALE_MINUTES = 120;

/** Règles d'alerte (fonction pure, testée). */
export function evaluateHealth(snapshot: HealthSnapshot): Detected[] {
  const found: Detected[] = [];
  const lastRun = snapshot.lastRunAt ? Date.parse(snapshot.lastRunAt.replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(snapshot.lastRunAt) ? "" : "Z")) : NaN;
  const minutes = Number.isFinite(lastRun) ? (snapshot.now - lastRun) / 60_000 : Infinity;
  if (minutes > PIPELINE_STALE_MINUTES) {
    found.push({ key: "PIPELINE_STOPPED", severity: "critical", title: "Pipeline arrêté", detail: Number.isFinite(minutes) ? `Aucune exécution planifiée depuis ${Math.round(minutes)} min.` : "Aucune exécution planifiée enregistrée." });
  } else if (snapshot.lastRunStatus === "failed") {
    found.push({ key: "LAST_RUN_FAILED", severity: "warning", title: "Dernière exécution en échec", detail: "La dernière exécution planifiée s'est terminée en erreur." });
  }
  if (snapshot.rawItemsLast6h === 0) {
    found.push({ key: "RSS_DOWN", severity: "critical", title: "Collecte RSS à l'arrêt", detail: "Aucun nouveau sujet RSS depuis 6 h : flux injoignables ou collecte bloquée." });
  }
  const top = snapshot.funnel.blockers.filter((entry) => entry.code !== "AWAITING_REVIEW").slice(0, 3);
  if (snapshot.inPublicationWindow && snapshot.funnel.drafts >= BACKLOG_MIN_DRAFTS && snapshot.publishedLast6h === 0) {
    const causes = top.length ? top.map((entry) => `${entry.label} : ${entry.count}`).join(" ; ") : "aucune cause enregistrée";
    found.push({ key: "BACKLOG_BLOCKED", severity: "critical", title: "Brouillons bloqués, aucune publication", detail: `${snapshot.funnel.drafts} brouillon(s) sur 24 h, 0 publication depuis 2 h. Causes : ${causes}.` });
  }
  if (aiUnavailable(snapshot.recentSlots)) {
    const last = snapshot.recentSlots?.[0]?.details ?? "";
    found.push({ key: "AI_UNAVAILABLE", severity: "critical", title: "Fournisseur IA indisponible", detail: `Les derniers créneaux échouent faute de moteur IA. Dernière cause : ${last.slice(0, 400)}` });
  }
  if ((snapshot.freshSubjects ?? 0) > 0 && snapshot.publishedLast6h === 0 && snapshot.funnel.drafts < BACKLOG_MIN_DRAFTS) {
    found.push({ key: "NO_PUBLICATION_2H", severity: "critical", title: "Aucune publication depuis 2 h", detail: `${snapshot.freshSubjects} sujet(s) RSS daté(s) des dernières 24 h disponibles, aucune publication depuis 2 h.` });
  }
  if (snapshot.publishedToday !== undefined && snapshot.parisHour !== undefined && (snapshot.freshSubjects ?? 0) > 0) {
    const expected = expectedByHour(snapshot.parisHour);
    if (snapshot.publishedToday + TARGET_LAG_TOLERANCE <= expected) {
      found.push({ key: "DAILY_TARGET_LATE", severity: "warning", title: "Retard sur l'objectif quotidien", detail: `${snapshot.publishedToday}/${DAILY_TARGET} publiés, ${expected} attendus à ${snapshot.parisHour} h (Paris).` });
    }
  }
  const configured = (snapshot.providers ?? []).filter((entry) => entry.configured);
  if (configured.length && !configured.some((entry) => entry.available)) {
    found.push({ key: "AI_ALL_PROVIDERS_DOWN", severity: "critical", title: "Tous les fournisseurs IA désactivés", detail: configured.map((entry) => `${entry.provider} : ${entry.state}${entry.lastStatus ? ` (HTTP ${entry.lastStatus})` : ""}`).join(" ; ") });
  } else {
    const down = configured.filter((entry) => !entry.available);
    if (down.length) found.push({ key: "AI_PROVIDER_DOWN", severity: "warning", title: "Fournisseur IA de secours désactivé", detail: down.map((entry) => `${entry.provider} : ${entry.state}${entry.lastStatus ? ` (HTTP ${entry.lastStatus})` : ""} — ${(entry.lastError ?? "").slice(0, 160)}`).join(" ; ") });
  }
  if ((snapshot.deadLetters ?? 0) >= DEAD_LETTER_ALERT) {
    found.push({ key: "QUEUE_DEAD_LETTERS", severity: "warning", title: "Tâches en file morte", detail: `${snapshot.deadLetters} tâche(s) ont épuisé leurs essais (news-dead-letter / editorial_dlq).` });
  }
  if (snapshot.r2Ok === false) found.push({ key: "R2_DOWN", severity: "critical", title: "Stockage R2 inaccessible", detail: "La sonde R2 (lecture du manifeste) a échoué : copies de secours et images hébergées indisponibles." });
  if (snapshot.d1Ok === false) found.push({ key: "D1_DEGRADED", severity: "critical", title: "Base D1 en erreur", detail: "La sonde D1 (SELECT 1) a échoué." });
  if (snapshot.funnel.queryError) {
    found.push({ key: "LAST_RUN_FAILED", severity: "warning", title: "Supervision partielle", detail: `Lecture de l'entonnoir impossible : ${snapshot.funnel.queryError}` });
  }
  const imageBlocked = snapshot.funnel.blockers.filter((entry) => entry.code === "MISSING_IMAGE" || entry.code === "PHOTO_RIGHTS_OR_HD_UNVERIFIED").reduce((sum, entry) => sum + entry.count, 0);
  if (snapshot.funnel.drafts >= BACKLOG_MIN_DRAFTS && imageBlocked * 2 >= snapshot.funnel.drafts) {
    found.push({ key: "NO_VALID_IMAGES", severity: "warning", title: "Images manquantes", detail: `${imageBlocked} brouillon(s) sur ${snapshot.funnel.drafts} bloqués faute d'image aux droits vérifiés.` });
  }
  return found;
}

export type IncidentRow = {
  key: string;
  severity: Severity;
  status: "open" | "resolved";
  first_seen: string;
  last_seen: string;
  occurrences: number;
  notified_at: string | null;
  notify_attempts: number;
  escalated_at: string | null;
};

/** Faut-il (re)notifier, et faut-il escalader ? (fonction pure, testée). */
export function decideNotification(row: Pick<IncidentRow, "notified_at" | "notify_attempts" | "first_seen" | "escalated_at" | "severity">, now: number) {
  const notifiedAt = row.notified_at ? Date.parse(row.notified_at) : NaN;
  const cooledDown = !Number.isFinite(notifiedAt) || now - notifiedAt >= NOTIFY_COOLDOWN_HOURS * 3_600_000;
  const canRetry = row.notify_attempts < MAX_NOTIFY_ATTEMPTS;
  const age = now - Date.parse(row.first_seen);
  const escalate = row.severity === "critical" && !row.escalated_at && age >= ESCALATE_AFTER_HOURS * 3_600_000;
  return { notify: (cooledDown && canRetry) || escalate, escalate, exhausted: !canRetry && !Number.isFinite(notifiedAt) };
}

export type Notifier = (message: { to: string[]; subject: string; text: string }) => Promise<{ ok: boolean; error?: string }>;

export type SupervisorEnv = {
  DB: D1Database;
  RESEND_API_KEY?: string;
  ALERT_EMAIL_TO?: string;
  ALERT_EMAIL_ESCALATION?: string;
  ALERT_EMAIL_FROM?: string;
  PUBLIC_SITE_URL?: string;
};

/** Envoi via l'API HTTP de Resend (aucune dépendance). */
export function resendNotifier(env: SupervisorEnv, fetcher: typeof fetch = fetch): Notifier {
  return async ({ to, subject, text }) => {
    if (!env.RESEND_API_KEY) return { ok: false, error: "RESEND_API_KEY absent" };
    if (!to.length) return { ok: false, error: "ALERT_EMAIL_TO absent" };
    try {
      const response = await fetcher("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ from: env.ALERT_EMAIL_FROM ?? "Bobo News <alertes@bobo-news.com>", to, subject, text }),
        signal: AbortSignal.timeout(15_000),
      });
      return response.ok ? { ok: true } : { ok: false, error: `HTTP ${response.status}` };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  };
}

export async function ensureSupervisorSchema(db: D1Database) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS supervisor_incidents (
      key TEXT PRIMARY KEY, severity TEXT NOT NULL, title TEXT NOT NULL, detail TEXT,
      status TEXT NOT NULL DEFAULT 'open', first_seen TEXT NOT NULL, last_seen TEXT NOT NULL,
      occurrences INTEGER NOT NULL DEFAULT 1, notified_at TEXT, notify_attempts INTEGER NOT NULL DEFAULT 0,
      last_notify_error TEXT, escalated_at TEXT, resolved_at TEXT)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS supervisor_incident_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL, event TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS supervisor_heartbeat (
      id INTEGER PRIMARY KEY CHECK (id = 1), at TEXT NOT NULL, ok INTEGER NOT NULL, detail TEXT)`),
  ]);
}

async function logEvent(db: D1Database, key: string, event: string, detail: string | null, at: string) {
  await db.prepare("INSERT INTO supervisor_incident_log (key, event, detail, created_at) VALUES (?, ?, ?, ?)").bind(key, event, detail, at).run();
}

function isParisPublicationHour(now: number) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(new Date(now)));
  return hour >= 0 && hour <= 23;
}

export async function readSnapshot(db: D1Database, now = Date.now()): Promise<HealthSnapshot> {
  const safe = async <T>(promise: Promise<T>) => { try { return await promise; } catch { return null; } };
  const parisDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(now));
  const parisHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(new Date(now)));
  // Début du jour de Paris en UTC (published_at est stocké en UTC, format SQLite).
  const offsetHours = (Date.parse(new Date(now).toLocaleString("en-US", { timeZone: "Europe/Paris" })) - Date.parse(new Date(now).toLocaleString("en-US", { timeZone: "UTC" }))) / 3_600_000;
  const dayStartUtc = new Date(Date.parse(`${parisDay}T00:00:00Z`) - offsetHours * 3_600_000).toISOString().replace("T", " ").slice(0, 19);
  await ensureIllustrationSchema(db);
  const [lastRun, raw6h, pub6h, funnel, slots, today, fresh] = await Promise.all([
    safe(db.prepare("SELECT started_at, status FROM automation_runs ORDER BY started_at DESC LIMIT 1").first<{ started_at: string; status: string }>()),
    safe(db.prepare("SELECT COUNT(*) AS n FROM raw_items WHERE created_at >= datetime('now', '-6 hours')").first<{ n: number }>()),
    safe(db.prepare("SELECT COUNT(*) AS n FROM article_drafts WHERE publication_batch IS NULL AND status = 'published' AND published_at >= datetime('now', '-2 hours')").first<{ n: number }>()),
    computeFunnel(db, 24),
    // Index (cron, status, started_at) : 4 lignes lues.
    safe(db.prepare("SELECT details, articles_published AS published FROM automation_runs WHERE cron = '4-59/15 * * * *' AND status = 'completed' ORDER BY started_at DESC LIMIT 4").all<{ details: string | null; published: number }>()),
    safe(db.prepare("SELECT COUNT(*) AS n FROM article_drafts WHERE publication_batch IS NULL AND status = 'published' AND published_at >= ?").bind(dayStartUtc).first<{ n: number }>()),
    // Borné : on veut seulement savoir s'il reste de la matière fraîche.
    safe(db.prepare("SELECT COUNT(*) AS n FROM (SELECT 1 FROM raw_items WHERE created_at >= datetime('now','-24 hours') AND datetime(published_at) BETWEEN datetime('now','-24 hours') AND datetime('now') LIMIT 50)").first<{ n: number }>()),
  ]);
  return {
    now,
    lastRunAt: lastRun?.started_at ?? null,
    lastRunStatus: lastRun?.status ?? null,
    rawItemsLast6h: Number(raw6h?.n ?? 0),
    publishedLast6h: Number(pub6h?.n ?? 0),
    inPublicationWindow: isParisPublicationHour(now),
    funnel,
    recentSlots: slots?.results ?? [],
    publishedToday: today ? Number(today.n ?? 0) : undefined,
    parisHour,
    freshSubjects: fresh ? Number(fresh.n ?? 0) : undefined,
  };
}

/** Un passage du superviseur. Ne lève jamais : les erreurs deviennent des incidents. */
/** Réparations autorisées, fournies par le Worker (relance, bascule de fournisseur). */
export type Healer = (incidents: Detected[]) => Promise<string[]>;

export async function runSupervisor(env: SupervisorEnv, options: { now?: number; notifier?: Notifier; snapshot?: HealthSnapshot; healer?: Healer; probes?: () => Promise<Partial<HealthSnapshot>> } = {}) {
  const now = options.now ?? Date.now();
  const at = new Date(now).toISOString();
  const notifier = options.notifier ?? resendNotifier(env);
  const report = { detected: [] as Detected[], notified: [] as string[], failed: [] as string[], resolved: [] as string[], escalated: [] as string[], healed: [] as string[] };
  await ensureSupervisorSchema(env.DB);
  try {
    const snapshot = { ...(options.snapshot ?? await readSnapshot(env.DB, now)), ...(options.probes ? await options.probes().catch(() => ({})) : {}) };
    const detected = evaluateHealth(snapshot);
    report.detected = detected;
    // Récupération automatique d'abord ; l'alerte part si l'incident persiste (cooldown).
    if (options.healer && detected.length) {
      try {
        report.healed = await options.healer(detected);
        for (const action of report.healed) await logEvent(env.DB, "HEALER", "action", action, at);
      } catch (error) {
        await logEvent(env.DB, "HEALER", "failed", error instanceof Error ? error.message : String(error), at);
      }
    }
    const recipients = (env.ALERT_EMAIL_TO ?? "").split(",").map((value) => value.trim()).filter(Boolean);
    const escalation = (env.ALERT_EMAIL_ESCALATION ?? "").split(",").map((value) => value.trim()).filter(Boolean);

    for (const incident of detected) {
      const existing = await env.DB.prepare("SELECT * FROM supervisor_incidents WHERE key = ?").bind(incident.key).first<IncidentRow>();
      if (!existing || existing.status === "resolved") {
        await env.DB.prepare(`INSERT INTO supervisor_incidents (key, severity, title, detail, status, first_seen, last_seen, occurrences, notified_at, notify_attempts, last_notify_error, escalated_at, resolved_at)
          VALUES (?, ?, ?, ?, 'open', ?, ?, 1, NULL, 0, NULL, NULL, NULL)
          ON CONFLICT(key) DO UPDATE SET severity = excluded.severity, title = excluded.title, detail = excluded.detail, status = 'open', first_seen = excluded.first_seen,
            last_seen = excluded.last_seen, occurrences = 1, notified_at = NULL, notify_attempts = 0, last_notify_error = NULL, escalated_at = NULL, resolved_at = NULL`)
          .bind(incident.key, incident.severity, incident.title, incident.detail, at, at).run();
        await logEvent(env.DB, incident.key, "opened", incident.detail, at);
      } else {
        await env.DB.prepare("UPDATE supervisor_incidents SET severity = ?, title = ?, detail = ?, last_seen = ?, occurrences = occurrences + 1 WHERE key = ?")
          .bind(incident.severity, incident.title, incident.detail, at, incident.key).run();
      }
      const row = await env.DB.prepare("SELECT * FROM supervisor_incidents WHERE key = ?").bind(incident.key).first<IncidentRow>();
      if (!row) continue;
      const decision = decideNotification(row, now);
      if (!decision.notify) continue;
      // E-mail en veille tant que Resend n'est pas configuré : l'incident reste
      // visible dans l'admin, sans fabriquer un faux « échec d'envoi ».
      if (!env.RESEND_API_KEY || !recipients.length) continue;
      const to = decision.escalate ? [...new Set([...recipients, ...escalation])] : recipients;
      const prefix = decision.escalate ? "[ESCALADE] " : incident.severity === "critical" ? "[CRITIQUE] " : "[Alerte] ";
      const result = await notifier({
        to,
        subject: `${prefix}Bobo News — ${incident.title}`,
        text: `${incident.title}\n\n${incident.detail}\n\nPremière détection : ${row.first_seen}\nOccurrences : ${row.occurrences}\nTableau de bord : ${(env.PUBLIC_SITE_URL ?? "https://bobo-news.com").replace(/\/$/, "")}/admin`,
      });
      if (result.ok) {
        await env.DB.prepare(`UPDATE supervisor_incidents SET notified_at = ?, notify_attempts = 0, last_notify_error = NULL${decision.escalate ? ", escalated_at = ?" : ""} WHERE key = ?`)
          .bind(...(decision.escalate ? [at, at, incident.key] : [at, incident.key])).run();
        await logEvent(env.DB, incident.key, decision.escalate ? "escalated" : "notified", to.join(", "), at);
        report.notified.push(incident.key);
        if (decision.escalate) report.escalated.push(incident.key);
      } else {
        await env.DB.prepare("UPDATE supervisor_incidents SET notify_attempts = notify_attempts + 1, last_notify_error = ? WHERE key = ?").bind(result.error ?? "inconnu", incident.key).run();
        await logEvent(env.DB, incident.key, "notify_failed", result.error ?? "inconnu", at);
        report.failed.push(incident.key);
      }
    }

    // Échec de notification : incident visible dans l'admin même sans e-mail.
    if (report.failed.length) {
      await env.DB.prepare(`INSERT INTO supervisor_incidents (key, severity, title, detail, status, first_seen, last_seen, occurrences)
        VALUES ('NOTIFICATION_FAILED', 'critical', 'Alertes e-mail non envoyées', ?, 'open', ?, ?, 1)
        ON CONFLICT(key) DO UPDATE SET detail = excluded.detail, status = 'open', last_seen = excluded.last_seen, occurrences = occurrences + 1, resolved_at = NULL`)
        .bind(`Échec d'envoi pour : ${report.failed.join(", ")}. Vérifier RESEND_API_KEY et ALERT_EMAIL_TO.`, at, at).run();
      await logEvent(env.DB, "NOTIFICATION_FAILED", "opened", report.failed.join(", "), at);
    }

    const active = new Set<string>([...detected.map((item) => item.key), ...(report.failed.length ? ["NOTIFICATION_FAILED"] : [])]);
    const open = await env.DB.prepare("SELECT key FROM supervisor_incidents WHERE status = 'open'").all<{ key: string }>();
    for (const { key } of open.results ?? []) {
      if (active.has(key)) continue;
      await env.DB.prepare("UPDATE supervisor_incidents SET status = 'resolved', resolved_at = ? WHERE key = ?").bind(at, key).run();
      await logEvent(env.DB, key, "resolved", null, at);
      report.resolved.push(key);
    }
    await env.DB.prepare("INSERT INTO supervisor_heartbeat (id, at, ok, detail) VALUES (1, ?, 1, ?) ON CONFLICT(id) DO UPDATE SET at = excluded.at, ok = 1, detail = excluded.detail")
      .bind(at, `${detected.length} incident(s)`).run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await env.DB.prepare("INSERT INTO supervisor_heartbeat (id, at, ok, detail) VALUES (1, ?, 0, ?) ON CONFLICT(id) DO UPDATE SET at = excluded.at, ok = 0, detail = excluded.detail")
      .bind(at, message.slice(0, 300)).run().catch(() => undefined);
  }
  return report;
}

/** État lisible par un moniteur externe : 503 si le superviseur ne bat plus. */
export async function supervisorHealth(db: D1Database, now = Date.now()) {
  try {
    const beat = await db.prepare("SELECT at, ok, detail FROM supervisor_heartbeat WHERE id = 1").first<{ at: string; ok: number; detail: string | null }>();
    const open = await db.prepare("SELECT key, severity, title FROM supervisor_incidents WHERE status = 'open' ORDER BY severity = 'critical' DESC, last_seen DESC").all<{ key: string; severity: string; title: string }>();
    const ageMinutes = beat ? Math.round((now - Date.parse(beat.at)) / 60_000) : null;
    const critical = (open.results ?? []).some((row) => row.severity === "critical");
    const healthy = ageMinutes !== null && ageMinutes <= HEARTBEAT_STALE_MINUTES && Boolean(beat?.ok) && !critical;
    return { healthy, heartbeatAgeMinutes: ageMinutes, heartbeatOk: Boolean(beat?.ok), openIncidents: open.results ?? [] };
  } catch {
    return { healthy: false, heartbeatAgeMinutes: null, heartbeatOk: false, openIncidents: [] };
  }
}
