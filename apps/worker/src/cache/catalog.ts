/**
 * Listes publiques d'articles servies depuis R2, D1 restant la source de référence.
 *
 * Des déclencheurs SQL notent chaque changement d'un article publié (ou qui
 * l'était) dans `catalog_changes`. Une liste n'est donc recalculée que pour les
 * articles réellement modifiés depuis sa dernière copie : quelques lignes lues
 * au lieu de 500 à chaque affichage. Si D1 ne répond pas, la dernière copie R2
 * est servie telle quelle.
 */

export type ListSpec = { key: string; category?: string; limit: number; summary: boolean };
export type EntryMeta = { tbl: "articles" | "article_drafts"; id: string; slug: string; time: number; category: string };
export type ListEntry = { meta: EntryMeta; item: unknown };
type Snapshot = { version: number; spec: ListSpec; entries: ListEntry[] };

export type CatalogDeps = {
  db: D1Database;
  bucket?: R2Bucket;
  /** Liste complète depuis D1 (articles éligibles, déjà triés, au plus `limit`). */
  fullBuild: (spec: ListSpec) => Promise<ListEntry[]>;
  /** Lignes modifiées, relues par identifiant ; null si l'article n'est plus publiable. */
  loadChanged: (keys: Array<{ tbl: EntryMeta["tbl"]; id: string }>) => Promise<Map<string, ListEntry | null>>;
  /** Forme publique d'un article dans une liste (résumé sans texte, etc.). */
  present: (item: unknown, spec: ListSpec) => unknown;
  /** Panne simulée sur une requête : ignorer la mémoire pour prouver le secours R2. */
  bypassMemory?: boolean;
};

const SNAPSHOT_PREFIX = "catalog/v1/";
const MAX_DELTA = 300;
const VERSION_TTL_MS = 15_000;
const memory = new Map<string, { snapshot: Snapshot; body: string; checkedAt: number }>();
let versionCache: { value: number; at: number } | null = null;

export const CATALOG_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS catalog_changes (id INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT NOT NULL, row_id TEXT NOT NULL, slug TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP)`,
  ...(["articles", "article_drafts"] as const).flatMap((table) => [
    `CREATE TRIGGER IF NOT EXISTS trg_catalog_${table}_ins AFTER INSERT ON ${table} WHEN NEW.status = 'published'
      BEGIN INSERT INTO catalog_changes (tbl, row_id, slug) VALUES ('${table}', NEW.id, NEW.slug); END`,
    `CREATE TRIGGER IF NOT EXISTS trg_catalog_${table}_upd AFTER UPDATE ON ${table} WHEN OLD.status = 'published' OR NEW.status = 'published'
      BEGIN INSERT INTO catalog_changes (tbl, row_id, slug) VALUES ('${table}', NEW.id, NEW.slug); END`,
    `CREATE TRIGGER IF NOT EXISTS trg_catalog_${table}_del AFTER DELETE ON ${table} WHEN OLD.status = 'published'
      BEGIN INSERT INTO catalog_changes (tbl, row_id, slug) VALUES ('${table}', OLD.id, OLD.slug); END`,
  ]),
];

/** Crée la table des changements et ses déclencheurs (une fois par instance, depuis le cron). */
let schemaReady = false;
export async function ensureCatalogSchema(db: D1Database) {
  if (schemaReady) return;
  for (const statement of CATALOG_SCHEMA) await db.prepare(statement).run();
  schemaReady = true;
}

async function catalogVersionUncached(db: D1Database): Promise<number> {
  try {
    const row = await db.prepare("SELECT MAX(id) AS v FROM catalog_changes").first<{ v: number | null }>();
    return Number(row?.v ?? 0);
  } catch (error) {
    // Base neuve (ou première visite avant le premier cron) : le journal est créé ici.
    if (!/no such table: catalog_changes/i.test(String(error))) throw error;
    schemaReady = false;
    await ensureCatalogSchema(db);
    return 0;
  }
}

/** Dernier changement noté (lecture d'une ligne, gardée 15 s par instance). */
export async function catalogVersion(db: D1Database): Promise<number> {
  if (versionCache && Date.now() - versionCache.at < VERSION_TTL_MS) return versionCache.value;
  versionCache = { value: await catalogVersionUncached(db), at: Date.now() };
  return versionCache.value;
}

async function sha(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

async function readSnapshot(bucket: R2Bucket | undefined, key: string): Promise<Snapshot | null> {
  if (!bucket) return null;
  const object = await bucket.get(`${SNAPSHOT_PREFIX}${await sha(key)}.json`).catch(() => null);
  if (!object) return null;
  try { return JSON.parse(await object.text()) as Snapshot; } catch { return null; }
}

/** Copie R2 de la liste : un échec (R2 indisponible) ne doit jamais faire échouer la réponse. */
async function writeSnapshot(bucket: R2Bucket | undefined, snapshot: Snapshot) {
  if (!bucket) return;
  try { await writeSnapshotStrict(bucket, snapshot); } catch (error) { console.warn(JSON.stringify({ stage: "catalog_snapshot", event: "r2_write_failed", key: snapshot.spec.key, error: String(error).slice(0, 200) })); }
}

async function writeSnapshotStrict(bucket: R2Bucket, snapshot: Snapshot) {
  await bucket.put(`${SNAPSHOT_PREFIX}${await sha(snapshot.spec.key)}.json`, JSON.stringify(snapshot), {
    httpMetadata: { contentType: "application/json" },
    customMetadata: { key: snapshot.spec.key.slice(0, 300), version: String(snapshot.version), storedAt: new Date().toISOString() },
  });
}

function sortAndLimit(entries: ListEntry[], limit: number) {
  return entries.sort((a, b) => b.meta.time - a.meta.time).slice(0, limit);
}

const keyOf = (tbl: string, id: string) => `${tbl}:${id}`;

/** Applique les changements à une copie ; null si une reconstruction complète est préférable. */
export function applyDelta(snapshot: Snapshot, changed: Map<string, ListEntry | null>, version: number): Snapshot | null {
  const spec = snapshot.spec;
  const before = snapshot.entries.length;
  const entries = snapshot.entries.filter((entry) => !changed.has(keyOf(entry.meta.tbl, entry.meta.id)));
  const removed = before - entries.length;
  for (const entry of changed.values()) {
    if (!entry) continue;
    if (spec.category && entry.meta.category.toLowerCase() !== spec.category.toLowerCase()) continue;
    // Même règle que la lecture SQL : la table `articles` l'emporte sur les brouillons pour un même slug.
    const sameSlug = entries.findIndex((other) => other.meta.slug === entry.meta.slug);
    if (sameSlug >= 0) {
      if (entries[sameSlug].meta.tbl === "articles" && entry.meta.tbl === "article_drafts") continue;
      entries.splice(sameSlug, 1);
    }
    entries.push(entry);
  }
  const next = sortAndLimit(entries, spec.limit);
  // Un article retiré d'une liste pleine laisse un trou qu'un article plus ancien doit combler.
  if (removed > 0 && before >= spec.limit && next.length < spec.limit) return null;
  return { version, spec, entries: next };
}

/** Les entrées sont gardées déjà présentées (résumé sans texte : copie R2 légère). */
function render(snapshot: Snapshot, _deps?: CatalogDeps) {
  return JSON.stringify(snapshot.entries.map((entry) => entry.item));
}

function presentAll(entries: ListEntry[], deps: CatalogDeps, spec: ListSpec) {
  return entries.map((entry) => ({ meta: entry.meta, item: deps.present(entry.item, spec) }));
}

export type ServedList = { body: string; source: "memory" | "r2" | "delta" | "rebuild" | "r2-stale" | "memory-stale"; version: number; rowsHint?: number };

/** Sert une liste : mémoire, copie R2 à jour, mise à jour partielle, ou reconstruction. */
export async function serveList(deps: CatalogDeps, spec: ListSpec): Promise<ServedList> {
  const now = Date.now();
  const cached = deps.bypassMemory ? undefined : memory.get(spec.key);
  if (cached && now - cached.checkedAt < VERSION_TTL_MS) return { body: cached.body, source: "memory", version: cached.snapshot.version };

  let version: number;
  try {
    version = deps.bypassMemory ? await catalogVersionUncached(deps.db) : await catalogVersion(deps.db);
  } catch (error) {
    // D1 indisponible : dernière copie connue.
    if (cached) return { body: cached.body, source: "memory-stale", version: cached.snapshot.version };
    const stale = await readSnapshot(deps.bucket, spec.key);
    if (stale) return { body: render(stale, deps), source: "r2-stale", version: stale.version };
    throw error;
  }

  if (cached && cached.snapshot.version === version) {
    cached.checkedAt = now;
    return { body: cached.body, source: "memory", version };
  }
  const snapshot = cached?.snapshot ?? await readSnapshot(deps.bucket, spec.key);
  const remember = (next: Snapshot, source: ServedList["source"]) => {
    const body = render(next, deps);
    if (memory.size > 50) memory.clear();
    memory.set(spec.key, { snapshot: next, body, checkedAt: Date.now() });
    return { body, source, version: next.version };
  };
  if (snapshot && snapshot.version === version) return remember(snapshot, "r2");

  try {
    if (snapshot && version - snapshot.version <= MAX_DELTA && version >= snapshot.version) {
      const changes = (await deps.db.prepare("SELECT tbl, row_id FROM catalog_changes WHERE id > ? AND id <= ? ORDER BY id").bind(snapshot.version, version).all<{ tbl: EntryMeta["tbl"]; row_id: string }>()).results ?? [];
      const unique = [...new Map(changes.map((change) => [keyOf(change.tbl, String(change.row_id)), { tbl: change.tbl, id: String(change.row_id) }])).values()];
      const loaded = unique.length ? await deps.loadChanged(unique) : new Map<string, ListEntry | null>();
      const changed = new Map([...loaded].map(([key, entry]) => [key, entry ? { meta: entry.meta, item: deps.present(entry.item, spec) } : null]));
      const next = applyDelta(snapshot, changed, version);
      if (next) {
        await writeSnapshot(deps.bucket, next);
        return remember(next, "delta");
      }
    }
    const next: Snapshot = { version, spec, entries: presentAll(sortAndLimit(await deps.fullBuild(spec), spec.limit), deps, spec) };
    await writeSnapshot(deps.bucket, next);
    return remember(next, "rebuild");
  } catch (error) {
    if (snapshot) return { body: render(snapshot, deps), source: "r2-stale", version: snapshot.version };
    throw error;
  }
}

export function catalogEntryKey(tbl: string, id: string | number) {
  return keyOf(tbl, String(id));
}

/** Pour les tests. */
export function resetCatalogForTests() {
  memory.clear(); versionCache = null; schemaReady = false;
}
