/**
 * Émetteur du webhook « article publié » vers le Studio Bobo News (gestion.bobo-news.com).
 *
 * - Désactivé tant que STUDIO_WEBHOOK_URL et STUDIO_WEBHOOK_SECRET (32 caractères min.) ne sont
 *   pas configurés : aucun effet sur le site par défaut.
 * - Lit le journal catalog_changes à partir d'un curseur (clé primaire : aucune lecture de table
 *   complète, aucun sondage du Studio sur la base du site).
 * - Premier passage : le curseur est placé sur le dernier changement existant. Les anciens
 *   articles ne sont JAMAIS envoyés automatiquement (republication manuelle depuis le Studio).
 * - Seuls les articles publiés depuis moins de 48 h sont transmis ; lots de 25 au plus.
 * - Signature HMAC-SHA256 de « horodatage.corps » ; identifiant d'événement stable (rejeu sans effet).
 * - Budget D1 critique : rien n'est fait. Toute erreur est absorbée : le site n'en dépend jamais.
 * - Photo : transmise seulement si son origine autorise la réutilisation (STUDIO_PHOTO_KINDS).
 *   Sinon aucune photo n'est envoyée et le Studio place les publications en IMAGE_PENDING
 *   (jamais de fond générique ni de visuel typographique de remplacement).
 * - Provenance structurée (moteur photo v5, table photo_provenance) : original non signé,
 *   auteur, licence et son URL, page source, date de prise de vue, mention d'archive, score.
 *   Rien n'est inventé : un champ inconnu est omis. Deux requêtes groupées par lot, pas de N+1.
 */

type Db = D1Database;

export type StudioWebhookEnv = {
  DB: Db;
  STUDIO_WEBHOOK_URL?: string;
  STUDIO_WEBHOOK_SECRET?: string;
  /** Origines de photo réutilisables sur les réseaux (défaut : specific,wikimedia,openverse). */
  STUDIO_PHOTO_KINDS?: string;
  PUBLIC_SITE_URL?: string;
  MEDIA_PUBLIC_URL?: string;
};

const CURSOR_KEY = "studio_webhook_cursor";
const MAX_CHANGES = 60;
const MAX_ARTICLES = 25;
const FRESH_HOURS = 48;

async function hmacHex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function iso(value: unknown): string | null {
  if (!value) return null;
  const s = String(value).trim();
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s) ? `${s.replace(" ", "T")}Z` : s;
  const t = Date.parse(normalized);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

function parseList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return value.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

function absolute(url: unknown, base: string): string | null {
  if (typeof url !== "string" || !url.trim()) return null;
  try {
    const u = new URL(url, base);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Article du site → charge utile du Studio (aucune donnée inventée ; champs absents = omis). */
export type PhotoProvenance = {
  original?: string | null; author?: string | null; license?: string | null; licenseUrl?: string | null;
  sourcePage?: string | null; takenAt?: string | null; label?: string | null; score?: number | null;
};

/**
 * Ancien crédit libre du moteur photo (« Nature · Auteur / Wikimedia Commons (Licence) · Recadrage… ·
 * URL licence · page source ») → champs structurés. Seul ce qui est écrit est repris.
 */
export function parseLegacyCredit(credit: unknown): PhotoProvenance {
  if (typeof credit !== "string" || !credit.includes("·")) return {};
  const parts = credit.split("·").map((p) => p.trim()).filter(Boolean);
  const out: PhotoProvenance = {};
  const urls = parts.filter((p) => /^https:\/\//.test(p));
  out.licenseUrl = urls.find((u) => /creativecommons\.org|\/licen[cs]e/i.test(u)) ?? null;
  out.sourcePage = urls.find((u) => u !== out.licenseUrl) ?? null;
  const who = parts.find((p) => /\/\s*Wikimedia Commons|Openverse|Flickr/i.test(p) && !/^https?:/.test(p));
  if (who) {
    const m = who.match(/^(.*?)\s*\/\s*(?:Wikimedia Commons|Openverse|Flickr)\s*(?:\((.+)\))?$/i);
    if (m) {
      if (m[1] && !/^(inconnu|unknown|auteur inconnu)$/i.test(m[1])) out.author = m[1].slice(0, 120);
      if (m[2]) out.license = m[2].slice(0, 60);
    }
  }
  const nature = parts[0];
  if (/^photo d.archives?/i.test(nature)) out.label = nature.replace(/^photo d.archives/i, "Photo d'archive").slice(0, 60);
  else if (/^photo d.illustration/i.test(nature)) out.label = "Photo d'illustration";
  return out;
}

/** Les transformations CDN peuvent encapsuler une autre URL, parfois doublement encodée. */
export function isSiteCover(url: string | null | undefined): boolean {
  if (!url) return false;
  let path = url;
  for (let i = 0; i < 3; i++) {
    const next = path.replace(/%([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    if (path === next) break;
    path = next;
  }
  return /(?:^|[/?=&])(?:social|social[-_]visuals?|previews?|thumbnails?|thumbs?|covers?|og[-_]images?|studio-raster)(?:[./_?#&-]|$)/i.test(path);
}

export function toStudioArticle(row: Record<string, unknown>, env: StudioWebhookEnv, prov: PhotoProvenance = {}) {
  const site = (env.PUBLIC_SITE_URL || "https://bobo-news.com").replace(/\/$/, "");
  const media = (env.MEDIA_PUBLIC_URL || site).replace(/\/$/, "");
  const kinds = (env.STUDIO_PHOTO_KINDS || "specific,wikimedia,openverse,generated").split(",").map((s) => s.trim()).filter(Boolean);
  const imageUrl = absolute(row.image_url, `${media}/`);
  const kind = String(row.image_kind ?? "");
  const legacy = parseLegacyCredit(row.image_credit);
  const pick = <K extends keyof PhotoProvenance>(k: K) => prov[k] ?? legacy[k] ?? undefined;
  const httpsOrUndef = (v: unknown) => (typeof v === "string" && /^https:\/\//.test(v) ? v.slice(0, 600) : undefined);
  // Illustration générée : copie sans logo mais avec la mention IA (le Studio pose sa signature).
  // L'original du fournisseur, sans mention, n'est jamais transmis.
  const generated = kind === "generated";
  const clean = generated && imageUrl && /\/gen-[0-9a-f]{16}\/article\.webp$/.test(imageUrl) ? imageUrl.replace(/article\.webp$/, "studio.jpg") : undefined;
  const original = generated ? clean : isSiteCover(prov.original) ? undefined : httpsOrUndef(prov.original);
  const source = original ?? (generated || isSiteCover(imageUrl) ? null : imageUrl);
  const image = source && kinds.includes(kind)
    ? {
        url: source,
        // Photo brute non signée : le Studio y pose sa propre signature (jamais deux logos).
        original,
        credit: row.image_credit ? String(row.image_credit).slice(0, 200) : undefined,
        license: (generated ? "Création Bobo News (IA)" : pick("license") ?? `origine ${kind}${row.image_source ? ` — ${String(row.image_source).slice(0, 80)}` : ""}`).slice(0, 120),
        author: pick("author") ? String(pick("author")).slice(0, 120) : undefined,
        licenseUrl: httpsOrUndef(pick("licenseUrl")),
        sourcePage: httpsOrUndef(pick("sourcePage")),
        takenAt: pick("takenAt") ? String(pick("takenAt")).slice(0, 40) : undefined,
        label: generated ? "Illustration générée par IA" : pick("label") ? String(pick("label")).slice(0, 60) : undefined,
        score: typeof prov.score === "number" ? prov.score : undefined,
        alt: row.image_alt ? String(row.image_alt).slice(0, 400) : undefined,
        source: row.image_source ? String(row.image_source).slice(0, 300) : undefined,
      }
    : null;
  const sources = parseList(row.sources_json)
    .map((s) => (typeof s === "object" && s ? (s as Record<string, unknown>) : null))
    .filter((s): s is Record<string, unknown> => !!s && typeof s.url === "string" && /^https:\/\//.test(s.url))
    .map((s) => ({ url: String(s.url), title: s.title ? String(s.title).slice(0, 300) : undefined, publisher: s.publisher || s.name ? String(s.publisher ?? s.name).slice(0, 120) : undefined }));
  if (!sources.length && typeof row.source_url === "string" && /^https:\/\//.test(row.source_url)) sources.push({ url: row.source_url, title: undefined, publisher: row.source_name ? String(row.source_name).slice(0, 120) : undefined });
  const entities = parseList(row.tags_json ?? row.tags).map((t) => String(t).slice(0, 80)).filter(Boolean).slice(0, 30);
  return {
    id: `bn-${String(row.slug)}`.slice(0, 80),
    url: `${site}/articles/${encodeURIComponent(String(row.slug))}`,
    title: String(row.title ?? "").slice(0, 300),
    description: String(row.chapo || row.excerpt || "").slice(0, 2000),
    content: String(row.content ?? "").slice(0, 60_000),
    category: row.category ? String(row.category).slice(0, 60) : null,
    publishedAt: iso(row.published_at) ?? new Date().toISOString(),
    language: "fr",
    image,
    sources: sources.slice(0, 20),
    entities,
    badge: row.badge ? String(row.badge).slice(0, 40) : null,
  };
}

export interface EmitReport {
  status: "disabled" | "skipped_budget" | "initialized" | "idle" | "sent" | "failed";
  changes?: number;
  articles?: number;
  httpStatus?: number;
  error?: string;
}

async function getCursor(db: Db): Promise<number | null> {
  await db.prepare("CREATE TABLE IF NOT EXISTS resilience_state (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)").run();
  const row = await db.prepare("SELECT value FROM resilience_state WHERE key = ?").bind(CURSOR_KEY).first<{ value: string }>();
  return row ? Number(row.value) : null;
}

async function setCursor(db: Db, value: number): Promise<void> {
  await db.prepare("INSERT INTO resilience_state (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP").bind(CURSOR_KEY, String(value)).run();
}

/** Provenance des photos d'un lot : une requête groupée (table photo_provenance facultative). */
async function loadProvenance(env: StudioWebhookEnv, rows: Record<string, unknown>[]): Promise<Map<string, PhotoProvenance>> {
  const out = new Map<string, PhotoProvenance>();
  const ids = [...new Set(rows.map((r) => r.featured_image_media_id).filter((v): v is string => typeof v === "string" && !!v))].slice(0, MAX_ARTICLES);
  if (!ids.length) return out;
  const base = (env.MEDIA_PUBLIC_URL || "").replace(/\/$/, "");
  const marks = ids.map(() => "?").join(",");
  type Row = { id: string; storage_key_original: string | null; author?: string | null; license?: string | null; license_url?: string | null; source_page_url?: string | null; taken_at?: string | null; archive_label?: string | null; score?: number | null };
  let found: Row[];
  try {
    found = (await env.DB.prepare(`SELECT m.id, m.storage_key_original, p.author, p.license, p.license_url, p.source_page_url, p.taken_at, p.archive_label, p.score
      FROM media_assets m LEFT JOIN photo_provenance p ON p.media_id = m.id WHERE m.id IN (${marks})`).bind(...ids).all<Row>()).results ?? [];
  } catch {
    // Migration 0017 pas encore appliquée : original seul.
    found = (await env.DB.prepare(`SELECT id, storage_key_original FROM media_assets WHERE id IN (${marks})`).bind(...ids).all<Row>().catch(() => ({ results: [] as Row[] }))).results ?? [];
  }
  for (const r of found) {
    if (out.has(r.id)) continue;
    out.set(r.id, {
      original: base && r.storage_key_original ? `${base}/${r.storage_key_original}` : null,
      author: r.author ?? null, license: r.license ?? null, licenseUrl: r.license_url ?? null, sourcePage: r.source_page_url ?? null,
      takenAt: r.taken_at ?? null, label: r.archive_label ?? null, score: typeof r.score === "number" ? r.score : null,
    });
  }
  return out;
}

export async function emitStudioWebhook(env: StudioWebhookEnv, budgetLevel: string, fetcher: typeof fetch = fetch, now = new Date()): Promise<EmitReport> {
  const url = env.STUDIO_WEBHOOK_URL;
  const secret = env.STUDIO_WEBHOOK_SECRET;
  if (!url || !/^https:\/\//.test(url) || !secret || secret.length < 32) return { status: "disabled" };
  if (budgetLevel === "critical") return { status: "skipped_budget" };
  const cursor = await getCursor(env.DB);
  if (cursor === null) {
    // Mise en service : on part du dernier changement connu, sans rattrapage de l'historique.
    const max = await env.DB.prepare("SELECT MAX(id) AS v FROM catalog_changes").first<{ v: number | null }>();
    await setCursor(env.DB, Number(max?.v ?? 0));
    return { status: "initialized" };
  }
  const changes = (await env.DB.prepare("SELECT id, tbl, row_id FROM catalog_changes WHERE id > ? ORDER BY id LIMIT ?").bind(cursor, MAX_CHANGES).all<{ id: number; tbl: string; row_id: string }>()).results ?? [];
  if (!changes.length) return { status: "idle" };
  const last = changes[changes.length - 1].id;
  const since = new Date(now.getTime() - FRESH_HOURS * 3_600_000).toISOString().replace("T", " ").slice(0, 19);
  const rows: Record<string, unknown>[] = [];
  for (const tbl of ["articles", "article_drafts"] as const) {
    const ids = [...new Set(changes.filter((c) => c.tbl === tbl).map((c) => String(c.row_id)))].slice(0, MAX_ARTICLES);
    if (!ids.length) continue;
    const found = (await env.DB.prepare(`SELECT * FROM ${tbl} WHERE id IN (${ids.map(() => "?").join(",")}) AND status = 'published' AND slug IS NOT NULL AND published_at >= ?`).bind(...ids, since).all<Record<string, unknown>>()).results ?? [];
    rows.push(...found);
  }
  const seen = new Set<string>();
  const unique = rows.filter((r) => (seen.has(String(r.slug)) ? false : (seen.add(String(r.slug)), true)));
  const provenance = await loadProvenance(env, unique);
  const articles = unique
    .map((r) => toStudioArticle(r, env, provenance.get(String(r.featured_image_media_id ?? "")) ?? {}))
    .filter((a) => a.title.length >= 5)
    .slice(0, MAX_ARTICLES);
  if (!articles.length) {
    await setCursor(env.DB, last);
    return { status: "idle", changes: changes.length, articles: 0 };
  }
  const body = JSON.stringify({ event: "articles.batch", articles });
  const ts = String(Math.floor(now.getTime() / 1000));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8_000);
  try {
    const res = await fetcher(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-bobo-timestamp": ts, "x-bobo-signature": `sha256=${await hmacHex(secret, `${ts}.${body}`)}`, "x-bobo-event-id": `site-changes-${changes[0].id}-${last}` },
      body,
      signal: ctrl.signal,
    });
    // 2xx : livré. 4xx (hors 429) : refus définitif, on avance pour ne pas bloquer le flux.
    if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) await setCursor(env.DB, last);
    return { status: res.ok ? "sent" : "failed", changes: changes.length, articles: articles.length, httpStatus: res.status };
  } catch (error) {
    // Studio injoignable : on réessaiera au prochain passage (même identifiant d'événement).
    return { status: "failed", changes: changes.length, articles: articles.length, error: error instanceof Error ? error.message : String(error) };
  } finally {
    clearTimeout(timer);
  }
}
