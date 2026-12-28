import type { D1Database } from "@cloudflare/workers-types";

/**
 * Moteur IA multi-fournisseurs : Workers AI (principal), OpenRouter puis Gemini (secours).
 *
 * Chaque fournisseur a un disjoncteur persistant dans D1 (table ai_provider_health) :
 * - fermé : appels normaux ;
 * - ouvert : fournisseur écarté jusqu'à `opened_until` (aucun appel, aucun coût) ;
 * - semi-ouvert : délai écoulé, UN essai ; succès → fermé, échec → rouvert plus longtemps.
 *
 * Durée d'ouverture : clé refusée (401/403) 6 h ; quota (402/429) Retry-After ou backoff ;
 * pannes répétées (3 échecs consécutifs) backoff exponentiel 2, 4, 8… 60 min.
 * Un fournisseur défaillant n'arrête jamais la production : le suivant prend le relais.
 * Les clés ne sont jamais journalisées : seuls statut et message tronqué sont gardés.
 */

export type ProviderName = "workers-ai" | "openrouter" | "gemini";
export const PROVIDER_ORDER: ProviderName[] = ["workers-ai", "openrouter", "gemini"];

export type BreakerState = {
  provider: ProviderName;
  state: "closed" | "open" | "half_open";
  failures: number;
  trips: number;
  openedUntil: number | null;
  lastStatus: number | null;
  lastError: string | null;
  lastSuccessAt: number | null;
  lastFailureAt: number | null;
};

export const FAILURES_TO_OPEN = 3;
export const AUTH_OPEN_MS = 6 * 3_600_000;
export const BASE_OPEN_MS = 2 * 60_000;
export const MAX_OPEN_MS = 60 * 60_000;

export function closedState(provider: ProviderName): BreakerState {
  return { provider, state: "closed", failures: 0, trips: 0, openedUntil: null, lastStatus: null, lastError: null, lastSuccessAt: null, lastFailureAt: null };
}

/** Le fournisseur peut-il être appelé maintenant ? (semi-ouvert après le délai). */
export function canCall(state: BreakerState, now = Date.now()) {
  return state.state !== "open" || (state.openedUntil ?? 0) <= now;
}

export function backoffMs(trips: number) {
  return Math.min(MAX_OPEN_MS, BASE_OPEN_MS * 2 ** Math.max(0, trips - 1));
}

export type CallOutcome = { ok: true } | { ok: false; status?: number | null; error: string; retryAfterMs?: number | null; quota?: boolean };

/** Transition du disjoncteur après un appel (fonction pure, testée). */
export function nextState(previous: BreakerState, outcome: CallOutcome, now = Date.now()): BreakerState {
  if (outcome.ok) return { ...previous, state: "closed", failures: 0, trips: 0, openedUntil: null, lastSuccessAt: now };
  const failures = previous.failures + 1;
  const base = { ...previous, failures, lastStatus: outcome.status ?? null, lastError: outcome.error.slice(0, 300), lastFailureAt: now };
  const status = outcome.status ?? 0;
  const halfOpenTrial = previous.state === "open" && (previous.openedUntil ?? 0) <= now;
  let openFor: number | null = null;
  if (status === 401 || status === 403) openFor = AUTH_OPEN_MS;
  else if (status === 402 || status === 429 || outcome.quota) openFor = outcome.retryAfterMs && outcome.retryAfterMs > 0 ? Math.min(outcome.retryAfterMs, MAX_OPEN_MS) : backoffMs(previous.trips + 1);
  else if (halfOpenTrial || failures >= FAILURES_TO_OPEN) openFor = backoffMs(previous.trips + 1);
  if (openFor === null) return { ...base, state: previous.state === "open" ? "open" : "closed" };
  return { ...base, state: "open", trips: previous.trips + 1, openedUntil: now + openFor };
}

/** Délai Retry-After (secondes ou date HTTP) en millisecondes. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

/** Erreur transitoire qui justifie un nouvel essai rapide sur le même fournisseur. */
export function isTransient(status: number | null | undefined) {
  return status === undefined || status === null || status === 408 || status === 429 || status >= 500;
}

/**
 * Nouvel essai avec backoff exponentiel (1 s, 2 s…) pour les erreurs transitoires,
 * borné par le nombre d'essais et l'échéance globale.
 */
export async function withBackoff<T>(work: () => Promise<T>, options: { attempts?: number; baseMs?: number; deadline?: number; statusOf: (error: unknown) => number | null | undefined; sleep?: (ms: number) => Promise<void> }): Promise<T> {
  const attempts = options.attempts ?? 2;
  const sleep = options.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await work();
    } catch (error) {
      lastError = error;
      const status = options.statusOf(error);
      const delay = (options.baseMs ?? 1000) * 2 ** (attempt - 1);
      if (attempt >= attempts || !isTransient(status) || status === 429 || (options.deadline && Date.now() + delay > options.deadline)) break;
      await sleep(delay);
    }
  }
  throw lastError;
}

let schemaReady: Promise<void> | null = null;
async function ensureSchema(db: D1Database) {
  schemaReady ??= db.prepare(`CREATE TABLE IF NOT EXISTS ai_provider_health (
      provider TEXT PRIMARY KEY, state TEXT NOT NULL, failures INTEGER NOT NULL DEFAULT 0, trips INTEGER NOT NULL DEFAULT 0,
      opened_until INTEGER, last_status INTEGER, last_error TEXT, last_success_at INTEGER, last_failure_at INTEGER,
      calls INTEGER NOT NULL DEFAULT 0, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)`).run().then(() => undefined).catch((error) => { schemaReady = null; throw error; });
  await schemaReady;
}

type Row = { provider: ProviderName; state: BreakerState["state"]; failures: number; trips: number; opened_until: number | null; last_status: number | null; last_error: string | null; last_success_at: number | null; last_failure_at: number | null };

/** États des fournisseurs : une lecture de 3 lignes au plus. */
export async function readBreakers(db: D1Database): Promise<Record<ProviderName, BreakerState>> {
  const states = Object.fromEntries(PROVIDER_ORDER.map((name) => [name, closedState(name)])) as Record<ProviderName, BreakerState>;
  try {
    await ensureSchema(db);
    const rows = (await db.prepare("SELECT * FROM ai_provider_health").all<Row>()).results ?? [];
    for (const row of rows) {
      if (!PROVIDER_ORDER.includes(row.provider)) continue;
      states[row.provider] = { provider: row.provider, state: row.state, failures: row.failures, trips: row.trips, openedUntil: row.opened_until, lastStatus: row.last_status, lastError: row.last_error, lastSuccessAt: row.last_success_at, lastFailureAt: row.last_failure_at };
    }
  } catch { /* disjoncteurs illisibles : tous fermés, la production continue */ }
  return states;
}

export async function saveBreaker(db: D1Database, state: BreakerState) {
  try {
    await ensureSchema(db);
    await db.prepare(`INSERT INTO ai_provider_health (provider, state, failures, trips, opened_until, last_status, last_error, last_success_at, last_failure_at, calls, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
      ON CONFLICT(provider) DO UPDATE SET state = excluded.state, failures = excluded.failures, trips = excluded.trips, opened_until = excluded.opened_until,
        last_status = excluded.last_status, last_error = excluded.last_error, last_success_at = COALESCE(excluded.last_success_at, last_success_at),
        last_failure_at = COALESCE(excluded.last_failure_at, last_failure_at), calls = calls + 1, updated_at = CURRENT_TIMESTAMP`)
      .bind(state.provider, state.state, state.failures, state.trips, state.openedUntil, state.lastStatus, state.lastError, state.lastSuccessAt, state.lastFailureAt).run();
  } catch { /* suivi facultatif */ }
}

/** Réinitialise un disjoncteur (action administrative ou superviseur). */
export async function resetBreaker(db: D1Database, provider: ProviderName) {
  await saveBreaker(db, closedState(provider));
}

/** Vue publique (Mission Control, superviseur) : jamais de clé, message tronqué. */
export function describeBreaker(state: BreakerState, configured: boolean, now = Date.now()) {
  const available = configured && canCall(state, now);
  return {
    provider: state.provider,
    configured,
    available,
    state: !configured ? "non configuré" : state.state === "open" && !canCall(state, now) ? "désactivé temporairement" : state.state === "open" ? "essai de reprise" : "actif",
    reopensAt: state.state === "open" && state.openedUntil ? new Date(state.openedUntil).toISOString() : null,
    failures: state.failures,
    lastStatus: state.lastStatus,
    lastError: state.lastError,
    lastSuccessAt: state.lastSuccessAt ? new Date(state.lastSuccessAt).toISOString() : null,
    lastFailureAt: state.lastFailureAt ? new Date(state.lastFailureAt).toISOString() : null,
  };
}

export class GeminiError extends Error {
  status: number | null;
  retryAfterMs: number | null;
  constructor(message: string, status: number | null, retryAfterMs: number | null = null) {
    super(message);
    this.name = "GeminiError";
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Gemini API (Google AI Studio). Clé passée en en-tête x-goog-api-key, jamais dans l'URL.
 */
export async function geminiChat(apiKey: string, options: { model?: string; systemPrompt: string; userPrompt: string; maxTokens?: number; temperature?: number; timeoutMs?: number }, fetcher: typeof fetch = fetch) {
  const model = options.model || DEFAULT_GEMINI_MODEL;
  const startedAt = Date.now();
  let response: Response;
  try {
    response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: options.systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: options.userPrompt }] }],
        generationConfig: { temperature: options.temperature ?? 0.5, maxOutputTokens: Math.min(options.maxTokens ?? 8000, 8192) },
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
    });
  } catch (error) {
    throw new GeminiError(`Gemini : erreur réseau ou délai (${error instanceof Error ? error.message : String(error)})`.slice(0, 300), null);
  }
  if (!response.ok) {
    const text = (await response.text().catch(() => "")).slice(0, 400);
    let message = text;
    try { message = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? text; } catch { /* texte brut */ }
    throw new GeminiError(`Gemini HTTP ${response.status} (${model}) : ${message}`.slice(0, 400), response.status, parseRetryAfter(response.headers.get("retry-after")));
  }
  const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }> };
  const text = (data.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? "").join("").trim();
  if (!text) throw new GeminiError(`Gemini (${model}) : réponse vide (${data.candidates?.[0]?.finishReason ?? "sans motif"})`, 502);
  return { text, model: `gemini/${model}`, durationMs: Date.now() - startedAt };
}

/** Appels du jour par fournisseur de secours (plafond de dépense), jour UTC. */
export async function countProviderCall(db: D1Database, provider: ProviderName, day = new Date().toISOString().slice(0, 10)) {
  try {
    await db.prepare("CREATE TABLE IF NOT EXISTS ai_provider_daily (day TEXT NOT NULL, provider TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, provider))").run();
    await db.prepare("INSERT INTO ai_provider_daily (day, provider, calls) VALUES (?, ?, 1) ON CONFLICT(day, provider) DO UPDATE SET calls = calls + 1").bind(day, provider).run();
  } catch { /* compteur facultatif */ }
}

export async function providerCallsToday(db: D1Database, provider: ProviderName, day = new Date().toISOString().slice(0, 10)) {
  try {
    const row = await db.prepare("SELECT calls FROM ai_provider_daily WHERE day = ? AND provider = ?").bind(day, provider).first<{ calls: number }>();
    return Number(row?.calls ?? 0);
  } catch { return 0; }
}

export type ProviderAttempt<T> = {
  name: ProviderName;
  configured: boolean;
  /** Raison de ne pas appeler (plafond de dépense…) ; null pour appeler. */
  precheck?: () => Promise<string | null>;
  call: () => Promise<T>;
  /** Issue à enregistrer dans le disjoncteur ; null = échec qui n'est pas une panne du fournisseur. */
  classify: (error: unknown) => CallOutcome | null;
};

export class AllProvidersFailedError extends Error {
  errors: string[];
  constructor(errors: string[]) {
    super(`Aucun fournisseur IA disponible : ${errors.join(" ; ")}`.slice(0, 900));
    this.name = "AllProvidersFailedError";
    this.errors = errors;
  }
}

/**
 * Bascule ordonnée : le premier fournisseur configuré, disjoncteur fermé (ou en essai de
 * reprise) et sous ses plafonds répond. Chaque issue met à jour son disjoncteur.
 */
export async function failover<T>(attempts: Array<ProviderAttempt<T>>, breakers: Record<ProviderName, BreakerState>, save: (state: BreakerState) => Promise<void>, now: () => number = Date.now): Promise<{ provider: ProviderName; result: T }> {
  const errors: string[] = [];
  for (const attempt of attempts) {
    if (!attempt.configured) continue;
    const state = breakers[attempt.name];
    if (!canCall(state, now())) { errors.push(`${attempt.name} : désactivé jusqu'à ${new Date(state.openedUntil ?? 0).toISOString()} (${state.lastError ?? "pannes"})`); continue; }
    const skip = attempt.precheck ? await attempt.precheck() : null;
    if (skip) { errors.push(`${attempt.name} : ${skip}`); continue; }
    try {
      const result = await attempt.call();
      breakers[attempt.name] = nextState(state, { ok: true }, now());
      await save(breakers[attempt.name]);
      return { provider: attempt.name, result };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
      const outcome = attempt.classify(error);
      if (outcome) {
        breakers[attempt.name] = nextState(state, outcome, now());
        await save(breakers[attempt.name]);
      }
    }
  }
  throw new AllProvidersFailedError(errors.length ? errors : ["aucun fournisseur configuré"]);
}
