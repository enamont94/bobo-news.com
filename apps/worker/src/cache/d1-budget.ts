/**
 * Budget quotidien de lectures D1 (offre gratuite : 5 millions de lignes lues par jour).
 *
 * Chaque requête passée par la base « mesurée » ajoute ses lignes lues
 * (meta.rows_read) à un compteur en mémoire, ventilé par fonctionnalité (classement
 * du texte SQL), et versé dans D1 au plus toutes les 30 secondes :
 * - d1_budget : total du jour, additionné par toutes les instances (UPSERT) ;
 * - d1_budget_features : lignes lues et appels par fonctionnalité, plus les
 *   compteurs du cache public (« cache:… », appels seulement).
 * Le compteur couvre les lectures du Worker ; la mesure de référence (Cloudflare
 * GraphQL, qui inclut les requêtes externes) est relevée par le workflow horaire.
 */

export const D1_DAILY_ROW_LIMIT = 5_000_000;
/** Budget interne quotidien (fonctionnement nominal), 10 % du quota gratuit. */
export const D1_INTERNAL_BUDGET = 500_000;
/** 50 % du budget interne : alerte (journal, Mission Control, workflow de surveillance). */
export const D1_WATCH_THRESHOLD = 250_000;
/** 75 % : premiers allègements (superviseur et migration des anciens articles arrêtés). */
export const D1_WARN_THRESHOLD = 375_000;
/** 90 % : mode économie (caches publics 3× plus longs, index de recherche figé). */
export const D1_ECONOMY_THRESHOLD = 450_000;
/** Traitements non essentiels suspendus (superviseur, photos en lot, sondes IA). */
export const D1_SUSPEND_THRESHOLD = 1_000_000;
/** Protection renforcée : seuls la collecte (:05) et la publication (:35) tournent. */
export const D1_PROTECT_THRESHOLD = 1_500_000;
/** Réserve critique : plus aucun traitement automatique, seules les lectures du site. */
export const D1_CRITICAL_THRESHOLD = 4_200_000;

export type BudgetLevel = "ok" | "watch" | "warn" | "economy" | "suspend" | "protect" | "critical";
const LEVEL_ORDER: BudgetLevel[] = ["ok", "watch", "warn", "economy", "suspend", "protect", "critical"];

/** Niveau atteint ou dépassé (`atLeast(level, "economy")`). */
export function atLeast(level: BudgetLevel, threshold: BudgetLevel) {
  return LEVEL_ORDER.indexOf(level) >= LEVEL_ORDER.indexOf(threshold);
}

/** Fonctionnalités mesurées, dans l'ordre de reconnaissance du SQL. */
export const D1_FEATURES: Array<{ key: string; label: string; budget: number; pattern: RegExp }> = [
  { key: "budget", label: "Budget D1 (compteur)", budget: 10_000, pattern: /d1_budget/i },
  { key: "resilience", label: "Résilience (journal, copies)", budget: 40_000, pattern: /resilience_state|catalog_changes|search_index/i },
  { key: "schema", label: "Schéma (CREATE/PRAGMA)", budget: 20_000, pattern: /^\s*(CREATE|PRAGMA|ALTER|DROP)|sqlite_master|pragma_table_info/i },
  { key: "search", label: "Recherche", budget: 10_000, pattern: /LIKE \?/i },
  { key: "monitoring", label: "Supervision et administration", budget: 40_000, pattern: /ops_metrics|supervisor_|incidents|agent_logs|automation_runs|queue_events|queue_failures/i },
  { key: "article", label: "Page article", budget: 40_000, pattern: /slug = \?|article_sources|WHERE id IN/i },
  { key: "lists", label: "Listes publiques", budget: 60_000, pattern: /status = 'published' AND image_url IS NOT NULL[\s\S]*ORDER BY published_at DESC LIMIT/i },
  { key: "podcasts", label: "Podcasts", budget: 10_000, pattern: /podcast/i },
  { key: "audience", label: "Audience et publicité", budget: 30_000, pattern: /traffic_events|ad_events|ad_slots|analytics|search_logs/i },
  // 6 % du plafond quotidien (50 M). L'ancienne valeur, 100 000, datait de l'offre gratuite : elle arrêtait chaque nuit, sans alerte, la réparation des images.
  { key: "photos", label: "Photos (recherche, signature)", budget: 3_000_000, pattern: /media_assets|image_api_usage|image_search|image_strategy|photo_branding|photo_retrofit|serper|google_image/i },
  { key: "ai", label: "IA (appels, modèles)", budget: 50_000, pattern: /llm_calls|llm_free_models|ai_usage|neurons/i },
  { key: "pipeline", label: "Pipeline éditorial", budget: 150_000, pattern: /raw_items|cluster|article_drafts|pipeline|publishing_slots|sources/i },
  { key: "articles", label: "Articles (autres)", budget: 30_000, pattern: /\barticles\b/i },
];
const OTHER = { key: "other", label: "Autres", budget: 30_000 };

const classified = new Map<string, string>();
export function classifyQuery(sql: string): string {
  let feature = classified.get(sql);
  if (!feature) {
    feature = D1_FEATURES.find((entry) => entry.pattern.test(sql))?.key ?? OTHER.key;
    if (classified.size > 2000) classified.clear();
    classified.set(sql, feature);
  }
  return feature;
}

export function featureBudget(key: string) {
  return D1_FEATURES.find((entry) => entry.key === key)?.budget ?? OTHER.budget;
}

export function featureLabel(key: string) {
  return D1_FEATURES.find((entry) => entry.key === key)?.label ?? (key.startsWith("cache:") ? `Cache ${key.slice(6)}` : OTHER.label);
}

let pendingRows = 0;
/** feature -> [lignes lues, appels] en attente de versement. */
let pendingFeatures = new Map<string, [number, number]>();
let lastFlush = 0;
let schemaReady = false;
let cachedState: { day: string; rowsRead: number; features: Record<string, number>; featuresAt?: number; at: number } | null = null;
/** Quota atteint (erreur D1 vue) : critique jusqu'à minuit UTC. */
let exhaustedDay = "";

const originals = new WeakMap<object, D1PreparedStatement>();

function today() {
  return new Date().toISOString().slice(0, 10);
}

function addFeature(feature: string, rows: number, calls = 1) {
  const entry = pendingFeatures.get(feature) ?? [0, 0];
  entry[0] += rows; entry[1] += calls;
  pendingFeatures.set(feature, entry);
}

function add(rows: unknown, feature: string) {
  const value = Number(rows);
  const counted = Number.isFinite(value) && value > 0 ? value : 0;
  pendingRows += counted;
  addFeature(feature, counted);
}

/** Événement du cache public (memory, live, snapshot…) : compté sans ligne lue. */
export function recordCacheEvent(kind: string) {
  addFeature(`cache:${kind}`, 0);
}

export function noteD1Error(message: string) {
  if (/row read limit|exceeded D1|daily .*limit/i.test(message)) exhaustedDay = today();
}

function meterStatement(statement: D1PreparedStatement, feature: string): D1PreparedStatement {
  const proxy = new Proxy(statement, {
    get(target, prop) {
      if (prop === "bind") return (...values: unknown[]) => meterStatement(target.bind(...values), feature);
      if (prop === "all") return async () => { try { const result = await target.all(); add(result.meta?.rows_read, feature); return result; } catch (error) { noteD1Error(String(error)); throw error; } };
      if (prop === "run") return async () => { try { const result = await target.run(); add(result.meta?.rows_read, feature); return result; } catch (error) { noteD1Error(String(error)); throw error; } };
      if (prop === "first") {
        // first() ne renvoie pas meta : on passe par all() pour compter les lignes lues.
        return async (column?: string) => {
          try {
            const result = await target.all<Record<string, unknown>>();
            add(result.meta?.rows_read, feature);
            const row = result.results?.[0] ?? null;
            if (column === undefined) return row;
            return row ? (row[column] ?? null) : null;
          } catch (error) { noteD1Error(String(error)); throw error; }
        };
      }
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  originals.set(proxy, statement);
  featureOf.set(proxy, feature);
  return proxy;
}
const featureOf = new WeakMap<object, string>();

/** Base D1 dont chaque lecture est comptée. */
export function meterD1(db: D1Database): D1Database {
  return new Proxy(db, {
    get(target, prop) {
      if (prop === "prepare") return (sql: string) => meterStatement(target.prepare(sql), classifyQuery(sql));
      if (prop === "batch") {
        return async (statements: D1PreparedStatement[]) => {
          try {
            const results = await target.batch(statements.map((statement) => originals.get(statement) ?? statement));
            results.forEach((result, index) => add(result.meta?.rows_read, featureOf.get(statements[index]) ?? OTHER.key));
            return results;
          } catch (error) { noteD1Error(String(error)); throw error; }
        };
      }
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

async function ensureSchema(db: D1Database) {
  if (schemaReady) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS d1_budget (day TEXT PRIMARY KEY, rows_read INTEGER NOT NULL DEFAULT 0, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS d1_budget_features (day TEXT NOT NULL, feature TEXT NOT NULL, rows_read INTEGER NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, feature))").run();
  schemaReady = true;
}

/** Verse les compteurs en mémoire dans D1 (au plus toutes les 60 s, sauf `force`). */
export async function flushD1Budget(db: D1Database, force = false) {
  if (!pendingRows && !pendingFeatures.size) return;
  if (!force && Date.now() - lastFlush < 60_000) return;
  const rows = pendingRows;
  const features = pendingFeatures;
  pendingRows = 0;
  pendingFeatures = new Map();
  lastFlush = Date.now();
  const day = today();
  try {
    await ensureSchema(db);
    // Un seul aller-retour vers D1 : total du jour et ventilation dans le même lot.
    const statements = [...features].map(([feature, [featureRows, calls]]) => db.prepare(`INSERT INTO d1_budget_features (day, feature, rows_read, calls) VALUES (?, ?, ?, ?)
        ON CONFLICT(day, feature) DO UPDATE SET rows_read = rows_read + excluded.rows_read, calls = calls + excluded.calls`).bind(day, feature, featureRows, calls));
    if (rows) statements.unshift(db.prepare(`INSERT INTO d1_budget (day, rows_read, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(day) DO UPDATE SET rows_read = rows_read + excluded.rows_read, updated_at = CURRENT_TIMESTAMP`).bind(day, rows));
    if (statements.length) await db.batch(statements);
    if (cachedState?.day === day) {
      cachedState.rowsRead += rows;
      for (const [feature, [featureRows]] of features) cachedState.features[feature] = (cachedState.features[feature] ?? 0) + featureRows;
    }
  } catch (error) {
    noteD1Error(String(error));
    pendingRows += rows;
    for (const [feature, [featureRows, calls]] of features) addFeature(feature, featureRows, calls);
  }
}

// Plafonds opérationnels, indépendants du forfait du compte. Les budgets
// par fonctionnalité restent bas pour les tâches secondaires.
export function editorialThresholds(limit: number) {
  return {watch:Math.floor(limit*0.25),warn:Math.floor(limit*0.4),economy:Math.floor(limit*0.5),
    suspend:Math.floor(limit*0.65),protect:Math.floor(limit*0.9),critical:limit,budget:limit,limit};
}

export function levelFor(rowsRead: number, limit?: number): BudgetLevel {
  if (limit && Number.isSafeInteger(limit) && limit>0) {
    const thresholds = editorialThresholds(limit);
    for (const stage of ["critical","protect","suspend","economy","warn","watch"] as const) {
      if (rowsRead >= thresholds[stage]) return stage;
    }
    return "ok";
  }
  if (rowsRead >= D1_CRITICAL_THRESHOLD) return "critical";
  if (rowsRead >= D1_PROTECT_THRESHOLD) return "protect";
  if (rowsRead >= D1_SUSPEND_THRESHOLD) return "suspend";
  if (rowsRead >= D1_ECONOMY_THRESHOLD) return "economy";
  if (rowsRead >= D1_WARN_THRESHOLD) return "warn";
  if (rowsRead >= D1_WATCH_THRESHOLD) return "watch";
  return "ok";
}

export type BudgetState = { day: string; rowsRead: number; level: BudgetLevel; limit: number; features: Record<string, number> };

/**
 * Consommation du jour, lue au plus une fois par minute et par instance.
 * Par défaut une seule ligne (le total) : c'est ce que lit chaque visite publique.
 * `{ features: true }` relit aussi la ventilation (crons et file d'attente seulement),
 * pour que le suivi du budget ne devienne pas lui-même une source de lectures.
 */
export async function d1BudgetState(db: D1Database, options: { features?: boolean; limit?: number } = {}): Promise<BudgetState> {
  const day = today();
  if (exhaustedDay === day) return { day, rowsRead: cachedState?.day===day ? cachedState.rowsRead : 0, level: "critical", limit: options.limit ?? D1_DAILY_ROW_LIMIT, features: cachedState?.features ?? {} };
  const stale = !cachedState || cachedState.day !== day || Date.now() - cachedState.at > 60_000;
  const needFeatures = options.features && (stale || cachedState?.featuresAt === undefined || Date.now() - (cachedState.featuresAt ?? 0) > 60_000);
  if (stale || needFeatures) {
    try {
      await ensureSchema(db);
      const statements = [db.prepare("SELECT rows_read FROM d1_budget WHERE day = ?").bind(day)];
      if (needFeatures) statements.push(db.prepare("SELECT feature, rows_read FROM d1_budget_features WHERE day = ? AND feature NOT LIKE '%:%'").bind(day));
      const [total, features] = await db.batch(statements) as Array<D1Result<Record<string, unknown>>>;
      const previous = cachedState?.day === day ? cachedState : null;
      cachedState = {
        day,
        rowsRead: Number(total?.results?.[0]?.rows_read ?? 0),
        features: features ? Object.fromEntries((features.results ?? []).map((row) => [String(row.feature), Number(row.rows_read ?? 0)])) : previous?.features ?? {},
        featuresAt: features ? Date.now() : previous?.featuresAt,
        at: Date.now(),
      };
    } catch (error) {
      noteD1Error(String(error));
      if (exhaustedDay === day) return { day, rowsRead: cachedState?.day===day ? cachedState.rowsRead : 0, level: "critical", limit: options.limit ?? D1_DAILY_ROW_LIMIT, features: {} };
      cachedState = { day, rowsRead: cachedState?.day === day ? cachedState.rowsRead : 0, features: cachedState?.day === day ? cachedState.features : {}, featuresAt: cachedState?.featuresAt, at: Date.now() };
    }
  }
  const state = cachedState!;
  const rowsRead = state.rowsRead + pendingRows;
  const features = { ...state.features };
  for (const [feature, [rows]] of pendingFeatures) if (!feature.includes(":")) features[feature] = (features[feature] ?? 0) + rows;
  return { day, rowsRead, level: levelFor(rowsRead,options.limit), limit: options.limit ?? D1_DAILY_ROW_LIMIT, features };
}

/** Budget propre d'une fonctionnalité dépassé aujourd'hui (ses traitements non essentiels s'arrêtent). */
export function featureOverBudget(state: Pick<BudgetState, "features">, feature: string) {
  return (state.features[feature] ?? 0) >= featureBudget(feature);
}

/** Pour les tests. */
export function resetD1BudgetForTests() {
  pendingRows = 0; pendingFeatures = new Map(); lastFlush = 0; schemaReady = false; cachedState = null; exhaustedDay = ""; classified.clear();
}

/** Base « en panne » : toute requête échoue comme un quota D1 épuisé (simulation de secours). */
export function unavailableD1(): D1Database {
  const fail = async () => { throw new Error("D1_ERROR: database is unavailable (D1_OUTAGE_SIMULATION)"); };
  const statement: any = { bind: () => statement, all: fail, first: fail, run: fail, raw: fail };
  return { prepare: () => statement, batch: fail, exec: fail, dump: fail } as unknown as D1Database;
}

/**
 * Panne D1 simulée pour tout le Worker. D1_OUTAGE_SIMULATION vaut une date ISO de fin :
 * la base revient d'elle-même à cette heure, même si le test qui l'a lancée s'interrompt.
 * ("1" reste accepté pour compatibilité ; "0" ou une date passée = désactivée.)
 */
export function outageSimulationUntil(value: unknown, now = Date.now()): number | null {
  const text = String(value ?? "").trim();
  if (text === "1") return Number.POSITIVE_INFINITY;
  if (!/^\d{4}-\d{2}-\d{2}T/.test(text)) return null;
  const until = Date.parse(text);
  return Number.isFinite(until) && until > now ? until : null;
}

/**
 * Événement du pipeline (collecte, publication, résultat d'image, échec…) : compteur
 * incrémental versé avec le budget, sans aucune requête de comptage sur les tables.
 */
export function recordPipelineEvent(kind: string, count = 1) {
  if (count > 0) addFeature(`evt:${kind}`, 0, count);
}
