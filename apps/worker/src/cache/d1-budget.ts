/**
 * Budget quotidien de lectures D1 (offre gratuite : 5 millions de lignes lues par jour).
 *
 * Chaque requête passée par la base « mesurée » ajoute ses lignes lues
 * (meta.rows_read) à un compteur en mémoire, versé dans la table d1_budget au
 * plus toutes les 30 secondes (une seule écriture). Les traitements non
 * essentiels lisent ce compteur et se suspendent avant la limite Cloudflare.
 */

export const D1_DAILY_ROW_LIMIT = 5_000_000;
/** Au-delà : traitements non essentiels suspendus (photos en lot, signature, statistiques). */
export const D1_SAVE_THRESHOLD = 1_500_000;
/** Au-delà : plus de pipeline automatique ; seules les lectures du site continuent. */
export const D1_CRITICAL_THRESHOLD = 4_200_000;

export type BudgetLevel = "ok" | "save" | "critical";

let pendingRows = 0;
let lastFlush = 0;
let schemaReady = false;
let cachedState: { day: string; rowsRead: number; at: number } | null = null;
/** Quota atteint (erreur D1 vue) : critique jusqu'à minuit UTC. */
let exhaustedDay = "";

const originals = new WeakMap<object, D1PreparedStatement>();

function today() {
  return new Date().toISOString().slice(0, 10);
}

function add(rows: unknown) {
  const value = Number(rows);
  if (Number.isFinite(value) && value > 0) pendingRows += value;
}

export function noteD1Error(message: string) {
  if (/row read limit|exceeded D1|daily .*limit/i.test(message)) exhaustedDay = today();
}

function meterStatement(statement: D1PreparedStatement): D1PreparedStatement {
  const proxy = new Proxy(statement, {
    get(target, prop) {
      if (prop === "bind") return (...values: unknown[]) => meterStatement(target.bind(...values));
      if (prop === "all") return async () => { try { const result = await target.all(); add(result.meta?.rows_read); return result; } catch (error) { noteD1Error(String(error)); throw error; } };
      if (prop === "run") return async () => { try { const result = await target.run(); add(result.meta?.rows_read); return result; } catch (error) { noteD1Error(String(error)); throw error; } };
      if (prop === "first") {
        // first() ne renvoie pas meta : on passe par all() pour compter les lignes lues.
        return async (column?: string) => {
          try {
            const result = await target.all<Record<string, unknown>>();
            add(result.meta?.rows_read);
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
  return proxy;
}

/** Base D1 dont chaque lecture est comptée. */
export function meterD1(db: D1Database): D1Database {
  return new Proxy(db, {
    get(target, prop) {
      if (prop === "prepare") return (sql: string) => meterStatement(target.prepare(sql));
      if (prop === "batch") {
        return async (statements: D1PreparedStatement[]) => {
          try {
            const results = await target.batch(statements.map((statement) => originals.get(statement) ?? statement));
            for (const result of results) add(result.meta?.rows_read);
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
  schemaReady = true;
}

/** Verse le compteur en mémoire dans D1 (au plus toutes les 30 s, sauf `force`). */
export async function flushD1Budget(db: D1Database, force = false) {
  if (!pendingRows) return;
  if (!force && Date.now() - lastFlush < 30_000) return;
  const rows = pendingRows;
  pendingRows = 0;
  lastFlush = Date.now();
  try {
    await ensureSchema(db);
    await db.prepare(`INSERT INTO d1_budget (day, rows_read, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(day) DO UPDATE SET rows_read = rows_read + excluded.rows_read, updated_at = CURRENT_TIMESTAMP`).bind(today(), rows).run();
    if (cachedState?.day === today()) cachedState.rowsRead += rows;
  } catch (error) {
    noteD1Error(String(error));
    pendingRows += rows;
  }
}

export function levelFor(rowsRead: number): BudgetLevel {
  if (rowsRead >= D1_CRITICAL_THRESHOLD) return "critical";
  if (rowsRead >= D1_SAVE_THRESHOLD) return "save";
  return "ok";
}

/** Consommation du jour (lue au plus une fois par minute et par instance). */
export async function d1BudgetState(db: D1Database): Promise<{ day: string; rowsRead: number; level: BudgetLevel; limit: number }> {
  const day = today();
  if (exhaustedDay === day) return { day, rowsRead: D1_DAILY_ROW_LIMIT, level: "critical", limit: D1_DAILY_ROW_LIMIT };
  if (!cachedState || cachedState.day !== day || Date.now() - cachedState.at > 60_000) {
    try {
      await ensureSchema(db);
      const row = await db.prepare("SELECT rows_read FROM d1_budget WHERE day = ?").bind(day).first<{ rows_read: number }>();
      cachedState = { day, rowsRead: Number(row?.rows_read ?? 0), at: Date.now() };
    } catch (error) {
      noteD1Error(String(error));
      if (exhaustedDay === day) return { day, rowsRead: D1_DAILY_ROW_LIMIT, level: "critical", limit: D1_DAILY_ROW_LIMIT };
      cachedState = { day, rowsRead: cachedState?.day === day ? cachedState.rowsRead : 0, at: Date.now() };
    }
  }
  const rowsRead = cachedState.rowsRead + pendingRows;
  return { day, rowsRead, level: levelFor(rowsRead), limit: D1_DAILY_ROW_LIMIT };
}

/** Pour les tests. */
export function resetD1BudgetForTests() {
  pendingRows = 0; lastFlush = 0; schemaReady = false; cachedState = null; exhaustedDay = "";
}

/** Base « en panne » : toute requête échoue comme un quota D1 épuisé (simulation de secours). */
export function unavailableD1(): D1Database {
  const fail = async () => { throw new Error("D1_ERROR: database is unavailable (D1_OUTAGE_SIMULATION)"); };
  const statement: any = { bind: () => statement, all: fail, first: fail, run: fail, raw: fail };
  return { prepare: () => statement, batch: fail, exec: fail, dump: fail } as unknown as D1Database;
}
