/**
 * Index de recherche léger, segmenté, stocké dans R2.
 *
 * - Segments : `search/v1/seg/<nom>.json`, chacun une liste d'entrées
 *   { tbl, id, slug, time, item } ; `item` est la forme résumée publique (sans le texte).
 * - Manifeste : `search/v1/manifest.json` (liste des segments, état de construction).
 * - Construction progressive par le cron (curseur d'identifiant, chaque article lu
 *   une fois), puis mise à jour des seuls articles modifiés (journal catalog_changes).
 * - Recherche : segments gardés en mémoire de l'instance ; aucune lecture D1.
 */
import { searchCatalogItems } from "./catalog-search";

export type SearchTable = "articles" | "article_drafts";
export type SearchEntry = { tbl: SearchTable; id: string; slug: string; time: number; item: Record<string, unknown> };
export type SearchManifest = { version: 1; segments: string[]; updatedAt: string; complete: boolean; entries: number };

const PREFIX = "search/v1/";
const MANIFEST_KEY = `${PREFIX}manifest.json`;
const MANIFEST_TTL_MS = 2 * 60_000;
const DRAFT_SEGMENT_SIZE = 500;
const ARTICLE_SEGMENTS = 8;

let loaded: { manifest: SearchManifest; entries: SearchEntry[]; at: number } | null = null;

export function segmentOf(tbl: SearchTable, id: string): string {
  if (tbl === "article_drafts" && /^\d+$/.test(id)) return `d${Math.floor(Number(id) / DRAFT_SEGMENT_SIZE)}`;
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `${tbl === "articles" ? "a" : "x"}${hash % ARTICLE_SEGMENTS}`;
}

/** Forme compacte stockée : sans texte long (le chapô est tronqué). */
export function toSearchEntry(tbl: SearchTable, id: string, item: Record<string, unknown>, time: number): SearchEntry {
  const compact: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(item)) {
    if (key === "excerpt" && typeof value === "string") compact[key] = value.slice(0, 400);
    else if (typeof value === "string" && value.length > 600) continue;
    else compact[key] = value;
  }
  return { tbl, id, slug: String(item.slug ?? ""), time, item: compact };
}

async function readJson<T>(bucket: R2Bucket, key: string): Promise<T | null> {
  const object = await bucket.get(key).catch(() => null);
  if (!object) return null;
  try { return JSON.parse(await object.text()) as T; } catch { return null; }
}

async function writeJson(bucket: R2Bucket, key: string, value: unknown) {
  await bucket.put(key, JSON.stringify(value), { httpMetadata: { contentType: "application/json" }, customMetadata: { storedAt: new Date().toISOString() } });
}

export async function readManifest(bucket: R2Bucket): Promise<SearchManifest> {
  return (await readJson<SearchManifest>(bucket, MANIFEST_KEY)) ?? { version: 1, segments: [], updatedAt: "", complete: false, entries: 0 };
}

/**
 * Ajoute, remplace ou retire des articles dans leurs segments (lecture puis écriture
 * des seuls segments concernés).
 */
export async function updateSearchIndex(bucket: R2Bucket, upserts: SearchEntry[], removals: Array<{ tbl: SearchTable; id: string }>, options: { complete?: boolean } = {}) {
  const touched = new Map<string, { upserts: SearchEntry[]; removals: Set<string> }>();
  const slot = (name: string) => { let value = touched.get(name); if (!value) { value = { upserts: [], removals: new Set() }; touched.set(name, value); } return value; };
  for (const entry of upserts) slot(segmentOf(entry.tbl, entry.id)).upserts.push(entry);
  for (const removal of removals) slot(segmentOf(removal.tbl, removal.id)).removals.add(`${removal.tbl}:${removal.id}`);
  const manifest = await readManifest(bucket);
  const segments = new Set(manifest.segments);
  let delta = 0;
  for (const [name, change] of touched) {
    const current = (await readJson<SearchEntry[]>(bucket, `${PREFIX}seg/${name}.json`)) ?? [];
    const replaced = new Set([...change.upserts.map((entry) => `${entry.tbl}:${entry.id}`), ...change.removals]);
    const next = current.filter((entry) => !replaced.has(`${entry.tbl}:${entry.id}`)).concat(change.upserts);
    delta += next.length - current.length;
    if (next.length === current.length && !change.upserts.length && !current.some((entry) => change.removals.has(`${entry.tbl}:${entry.id}`))) continue;
    await writeJson(bucket, `${PREFIX}seg/${name}.json`, next);
    segments.add(name);
  }
  const nextManifest: SearchManifest = { version: 1, segments: [...segments].sort(), updatedAt: new Date().toISOString(), complete: options.complete ?? manifest.complete, entries: Math.max(0, manifest.entries + delta) };
  await writeJson(bucket, MANIFEST_KEY, nextManifest);
  loaded = null;
  return nextManifest;
}

/** Charge l'index (manifeste revérifié toutes les 2 min ; segments relus seulement s'ils ont changé). */
export async function loadSearchIndex(bucket: R2Bucket | undefined): Promise<{ manifest: SearchManifest; entries: SearchEntry[] } | null> {
  if (!bucket) return null;
  if (loaded && Date.now() - loaded.at < MANIFEST_TTL_MS) return loaded;
  const manifest = await readManifest(bucket);
  if (!manifest.segments.length) return null;
  if (loaded && loaded.manifest.updatedAt === manifest.updatedAt) { loaded.at = Date.now(); return loaded; }
  const lists = await Promise.all(manifest.segments.map((name) => readJson<SearchEntry[]>(bucket, `${PREFIX}seg/${name}.json`)));
  const entries = lists.flatMap((list) => list ?? []);
  loaded = { manifest, entries, at: Date.now() };
  return loaded;
}

/**
 * Recherche dans l'index ; les articles de la table `articles` l'emportent sur les
 * brouillons pour un même slug (même règle que les listes).
 */
export function searchIndexEntries(entries: SearchEntry[], query: string, limit: number) {
  const bySlug = new Map<string, SearchEntry>();
  for (const entry of entries) {
    const existing = bySlug.get(entry.slug);
    if (!existing || (existing.tbl === "article_drafts" && entry.tbl === "articles")) bySlug.set(entry.slug, entry);
  }
  const items = [...bySlug.values()].map((entry) => ({ ...entry.item, published_at: entry.item.published_at ?? entry.item.publishedAt ?? new Date(entry.time).toISOString() }));
  return searchCatalogItems(items as Array<Record<string, unknown>>, query, limit);
}

/** Pour les tests. */
export function resetSearchIndexForTests() {
  loaded = null;
}
