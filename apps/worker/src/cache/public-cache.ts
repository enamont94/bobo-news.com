/**
 * Cache des lectures publiques (liste et pages d'articles) et secours en cas de
 * panne ou de quota D1 épuisé.
 *
 * - Niveau 1 : mémoire de l'instance Worker, quelques dizaines de secondes.
 *   Il absorbe les rafales (page d'accueil, robots) sans relire D1.
 * - Niveau 2 : copie de la dernière réponse correcte dans R2 (gratuit). Elle
 *   n'est lue que si D1 échoue : le site continue d'afficher les articles.
 *
 * Aucune donnée privée : seules les routes publiques en GET, sans en-tête
 * Authorization, passent par ce cache.
 */

import { recordCacheEvent } from "./d1-budget";

export type PublicCacheEnv = { MEDIA_BUCKET?: R2Bucket };

type Entry = { body: string; status: number; contentType: string; expires: number };

const MEMORY_LIMIT = 400;
const memory = new Map<string, Entry>();
/** Dernière copie R2 écrite par cette instance, par clé (limite les écritures). */
const snapshotWrittenAt = new Map<string, number>();
/** Tant que D1 est indisponible, on sert directement la copie de secours. */
let degradedUntil = 0;
/** Lectures en cours par clé : des visites simultanées identiques partagent une seule lecture D1. */
type Outcome = { status: number; body: string; contentType: string; failure: string };
const inflight = new Map<string, Promise<Outcome>>();

const SNAPSHOT_PREFIX = "api-cache/v1/";

/** Routes publiques mises en cache. */
export type CacheRule = { ttlMs: number; snapshotEveryMs: number; snapshotFirstMs?: number };

export function publicCacheRule(method: string, url: URL, hasAuthorization: boolean): CacheRule | null {
  if (method !== "GET" || hasAuthorization) return null;
  const path = url.pathname.replace(/\/$/, "") || "/";
  if (path.startsWith("/articles/admin")) return null;
  // Les listes ont leur propre copie R2 versionnée (catalog.ts) : ici, simple filet de sécurité.
  if (path === "/articles" || path === "/articles/published" || path.startsWith("/articles/category/")) return { ttlMs: 30_000, snapshotEveryMs: 6 * 3_600_000 };
  if (path === "/articles/search") return { ttlMs: 60_000, snapshotEveryMs: 30 * 60_000 };
  // Page d'article : la copie R2 est réécrite à chaque modification (journal catalog_changes),
  // elle est donc servie en priorité tant qu'elle a moins de 24 h ; D1 seulement sinon.
  if (/^\/articles\/(slug\/)?[^/]+$/.test(path) && !/^\/articles\/(id|ask)$/.test(path)) return { ttlMs: 120_000, snapshotEveryMs: 6 * 3_600_000, snapshotFirstMs: 24 * 3_600_000 };
  if (path.startsWith("/article-seo/")) return { ttlMs: 300_000, snapshotEveryMs: 6 * 3_600_000 };
  if (path === "/podcast-episodes" || path.startsWith("/podcast-episodes/")) return { ttlMs: 120_000, snapshotEveryMs: 30 * 60_000 };
  return null;
}

export function cacheKey(url: URL) {
  const params = [...url.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b));
  const search = params.length ? `?${new URLSearchParams(params).toString()}` : "";
  return `${url.pathname.replace(/\/$/, "") || "/"}${search}`;
}

async function snapshotObjectKey(key: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return SNAPSHOT_PREFIX + [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Erreur typique d'un quota D1 épuisé ou d'une base injoignable. */
export function isDatabaseUnavailable(message: string) {
  return /D1_ERROR|exceeded D1|row read limit|daily .*limit|D1 DB|database is unavailable|Network connection lost|storage operation exceeded/i.test(message);
}

export function markDatabaseDegraded(ms = 5 * 60_000) {
  degradedUntil = Date.now() + ms;
}

export function databaseDegraded() {
  return Date.now() < degradedUntil;
}

function respond(body: string, status: number, contentType: string, source: string, maxAge: number) {
  return new Response(body, {
    status,
    headers: {
      "content-type": contentType,
      // Le site (Vercel) et les navigateurs peuvent réutiliser la réponse un court instant.
      "cache-control": `public, max-age=${maxAge}, stale-if-error=86400`,
      "x-bobo-cache": source,
    },
  });
}

async function readSnapshot(env: PublicCacheEnv, key: string): Promise<Response | null> {
  if (!env.MEDIA_BUCKET) return null;
  try {
    const object = await env.MEDIA_BUCKET.get(await snapshotObjectKey(key));
    if (!object) return null;
    const body = await object.text();
    const contentType = object.customMetadata?.contentType ?? "application/json";
    const response = respond(body, 200, contentType, "snapshot", 30);
    response.headers.set("x-bobo-snapshot-at", object.customMetadata?.storedAt ?? object.uploaded.toISOString());
    return response;
  } catch {
    return null;
  }
}

async function writeSnapshot(env: PublicCacheEnv, key: string, body: string, contentType: string) {
  if (!env.MEDIA_BUCKET) return;
  await env.MEDIA_BUCKET.put(await snapshotObjectKey(key), body, {
    httpMetadata: { contentType },
    customMetadata: { key: key.slice(0, 500), contentType, storedAt: new Date().toISOString() },
  });
}

function remember(key: string, entry: Entry) {
  if (memory.size >= MEMORY_LIMIT) {
    const oldest = memory.keys().next().value;
    if (oldest !== undefined) memory.delete(oldest);
  }
  memory.set(key, entry);
}

/**
 * Sert une route publique : mémoire, puis D1 (handler), puis copie R2 si D1 échoue.
 * `waitUntil` permet d'écrire la copie R2 sans retarder la réponse.
 */
export async function servePublicCached(
  env: PublicCacheEnv,
  url: URL,
  rule: CacheRule,
  handler: () => Promise<Response>,
  waitUntil: (promise: Promise<unknown>) => void,
  options: { bypassMemory?: boolean; simulatedOutage?: boolean } = {},
): Promise<Response> {
  const key = cacheKey(url);
  const now = Date.now();
  const cached = memory.get(key);
  const maxAge = Math.round(rule.ttlMs / 1000);
  if (cached && cached.expires > now && !options.bypassMemory) { recordCacheEvent("memory"); return respond(cached.body, cached.status, cached.contentType, "memory", maxAge); }

  if (databaseDegraded() || options.simulatedOutage) {
    const snapshot = await readSnapshot(env, key);
    if (snapshot) { recordCacheEvent("snapshot"); return snapshot; }
  }

  // Copie R2 récente servie avant D1 (pages d'articles) : aucune lecture D1.
  if (rule.snapshotFirstMs && !options.bypassMemory) {
    const fresh = await readSnapshot(env, key);
    const storedAt = Date.parse(fresh?.headers.get("x-bobo-snapshot-at") ?? "");
    if (fresh && Number.isFinite(storedAt) && now - storedAt < rule.snapshotFirstMs) {
      const body = await fresh.text();
      const contentType = fresh.headers.get("content-type") ?? "application/json";
      remember(key, { body, status: 200, contentType, expires: now + rule.ttlMs });
      recordCacheEvent("snapshot-fresh");
      return respond(body, 200, contentType, "snapshot-fresh", maxAge);
    }
  }

  const shared = inflight.get(key);
  const work: Promise<Outcome> = shared ?? (async () => {
    try {
      const response = await handler();
      const body = await response.text();
      return { status: response.status, body, contentType: response.headers.get("content-type") ?? "application/json", failure: response.status >= 500 ? body : "" };
    } catch (error) {
      return { status: 0, body: "", contentType: "application/json", failure: error instanceof Error ? error.message : String(error) };
    }
  })();
  if (!shared) { inflight.set(key, work); work.finally(() => inflight.delete(key)).catch(() => undefined); }
  const outcome = await work;

  if (outcome.status === 200) {
    if (shared) { recordCacheEvent("coalesced"); return respond(outcome.body, 200, outcome.contentType, "coalesced", maxAge); }
    recordCacheEvent("live");
    remember(key, { body: outcome.body, status: 200, contentType: outcome.contentType, expires: now + rule.ttlMs });
    const lastWrite = snapshotWrittenAt.get(key) ?? 0;
    if (now - lastWrite >= rule.snapshotEveryMs && !options.simulatedOutage) {
      snapshotWrittenAt.set(key, now);
      waitUntil(writeSnapshot(env, key, outcome.body, outcome.contentType).catch(() => snapshotWrittenAt.delete(key)));
    }
    return respond(outcome.body, 200, outcome.contentType, "live", maxAge);
  }

  // 404 et autres réponses définitives : renvoyées telles quelles.
  if (outcome.status > 0 && outcome.status < 500) return new Response(outcome.body, { status: outcome.status, headers: { "content-type": outcome.contentType } });

  // Une panne simulée sur une seule requête ne doit pas basculer tout le Worker en mode dégradé.
  if (isDatabaseUnavailable(outcome.failure) && !options.simulatedOutage) markDatabaseDegraded();
  const snapshot = await readSnapshot(env, key);
  if (snapshot) {
    recordCacheEvent("snapshot-fallback");
    snapshot.headers.set("x-bobo-cache", "snapshot-fallback");
    return snapshot;
  }
  recordCacheEvent("miss-error");
  if (outcome.status) return new Response(outcome.body, { status: outcome.status, headers: { "content-type": outcome.contentType, "cache-control": "no-store" } });
  return Response.json({ error: outcome.failure || "Service indisponible" }, { status: 503, headers: { "cache-control": "no-store" } });
}

/** Écrit la copie de secours d'une réponse déjà calculée (préchauffage par le cron). */
export async function storeSnapshot(env: PublicCacheEnv, url: URL, response: Response) {
  if (response.status !== 200) return false;
  const body = await response.text();
  await writeSnapshot(env, cacheKey(url), body, response.headers.get("content-type") ?? "application/json");
  snapshotWrittenAt.set(cacheKey(url), Date.now());
  return true;
}

export async function hasSnapshot(env: PublicCacheEnv, url: URL) {
  if (!env.MEDIA_BUCKET) return false;
  return Boolean(await env.MEDIA_BUCKET.head(await snapshotObjectKey(cacheKey(url))).catch(() => null));
}

/** Supprime la copie de secours (article dépublié). */
export async function deleteSnapshot(env: PublicCacheEnv, url: URL) {
  if (!env.MEDIA_BUCKET) return;
  await env.MEDIA_BUCKET.delete(await snapshotObjectKey(cacheKey(url))).catch(() => undefined);
  memory.delete(cacheKey(url));
}

/** Vide le cache mémoire (tests, publication d'un article). */
export function clearPublicMemoryCache() {
  memory.clear();
}
