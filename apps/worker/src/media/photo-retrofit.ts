/**
 * Refonte photographique rétroactive du catalogue publié.
 *
 * Chaque article publié est audité puis traité une seule fois (lots de 50,
 * reprise automatique, état persistant dans D1) :
 *   1. audit de la photo actuelle : présence, lien R2, droits (licence libre
 *      compatible avec un site financé par la publicité), pertinence, HD,
 *      doublon ;
 *   2. si la photo actuelle n'est pas conforme, recherche gratuite d'une
 *      meilleure photo libre de droits : photo principale de la page Wikipédia
 *      d'une personne, d'un lieu ou d'une institution cités, puis archives
 *      Wikimedia Commons, puis Openverse (licences commerciales uniquement) ;
 *   3. sans photo conforme : visuel éditorial typographique (aucune photo
 *      trompeuse, aucune photo aux droits incertains), article signalé.
 *
 * Les textes, URL et dates de publication ne sont jamais modifiés. L'ancienne
 * référence photo est sauvegardée pour permettre un retour arrière.
 * Aucun fournisseur payant (Google, Serper, Apify, Bright Data) n'est appelé.
 */
import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import type { AiBinding } from "../content/workers-ai";
import type { DownloadedImage, ImageCandidate } from "./media-types";
import { hasReusableLicense } from "./photo-rights";
import { downloadImage, hashBytes } from "./remote-image";
import { createMediaStorage } from "./media-storage";
import { createMediaAsset, findDuplicateMedia } from "./media-library";
import { isUsablePhoto, relevanceOf } from "./article-image-pipeline";
import { cleanArticleTitleForImageSearch } from "./image-query-generator";
import { reviewPhoto } from "./photo-review";
import { EDITORIAL_VISUAL_PROVIDER } from "./editorial-visual";
import { brandingStatus, registerBrandedPhoto } from "./photo-branding";
import { BRAND_CATEGORY_BADGES, BRAND_LOGO_BADGE } from "./brand-assets.generated";
import { BRAND_HEIGHT, BRAND_WIDTH, PHOTO_BRAND, brandCategorySlug } from "./brand-layout";
import { contextualPages, isContextualPhotoFile, nationalTeamPages, rotationIndex } from "./contextual-photo";
import { EXCELLENT_SCORE, judgePhoto, type PhotoVerdict } from "./visual-judge";
import { serviceScenes } from "./french-services";
import { searchPhotos, type FoundPhoto, type PhotoPlan } from "./visual-search";
import { PHOTO_ENGINE_VERSION, fetchCatalogue, findScoredPhotos, type PhotoCandidate, type PhotoScore } from "./photo-engine";

export type RetrofitEnv = {
  DB: D1Database; MEDIA_BUCKET?: R2Bucket; IMAGES?: ImagesBinding; MEDIA_PUBLIC_URL?: string; PUBLIC_SITE_URL?: string;
  AI?: AiBinding; WORKERS_AI_DAILY_NEURONS?: string; OPENROUTER_API_KEY?: string;
  NEWS_QUEUE?: { send(body: any, options?: { delaySeconds?: number }): Promise<unknown> };
  /** "v5" (défaut) : moteur noté sur 100 seul ; "legacy" : anciennes sources (retour arrière). */
  PHOTO_ENGINE?: string;
};

export const RETROFIT_BATCH_SIZE = 50;
const RETROFIT_TIME_BUDGET_MS = 11 * 60_000;
/** Marge sous la limite de sous-requêtes d'une exécution Cloudflare. */
const RETROFIT_SUBREQUEST_BUDGET = 600;
/** Requêtes sortantes (fetch) par exécution : le plan Cloudflare en autorise 50. */
const EXTERNAL_FETCH_BUDGET = 46;
const EXTERNAL_FETCH_STOP = 34;
/** Erreurs qui ne disent rien de l'article (quota, limite d'exécution) : on réessaie plus tard. */
export function isTransientError(message: string) { return /HTTP_429|Too many subrequests|SUBREQUEST|^QUOTA_|Too many API requests/i.test(message); }
/** Photo impossible à télécharger pour l'instant : à réessayer, jamais comptée comme refusée. */
export const isDownloadOutage = (message: string) => isTransientError(message) || /HTTP_5\d\d|fetch failed|network connection|timed? ?out|aborted/i.test(message);
const OPENVERSE_DAILY_LIMIT = 150;
const MAX_ATTEMPTS = 3;

/* ------------------------------------------------------------------ */
/* Fonctions pures (testées)                                            */
/* ------------------------------------------------------------------ */

export function normalizeWords(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const SENTENCE_STARTERS = new Set("le la les un une des du de d l au aux en et ou ce cet cette ces son sa ses leur leurs apres avant pourquoi comment quand qui que quoi face pres vers sous sur dans pour avec sans contre selon malgre entre depuis pendant alors ainsi mais donc encore voici voila nouvel nouvelle nouveau nouvelles nouveaux premier premiere derniers dernier derniere trois deux quatre cinq six sept huit neuf dix plus moins tout tous toute toutes il elle ils elles on nous vous je tu".split(" "));
const GENERIC_SINGLE = new Set("france etat gouvernement president ministre europe monde paris sport culture science tech politique international actualite direct video photo".split(" "));

/**
 * Noms propres probables (personnes, lieux, institutions, événements) du
 * titre puis du chapô, du plus spécifique au plus général. Les mots-clés de
 * l'article complètent la liste.
 */
export function entityCandidates(article: { title: string; excerpt?: string | null; tags?: string | null }): string[] {
  const found: string[] = [];
  const add = (value: string) => {
    const cleaned = value.replace(/^[’'\s-]+|[’'\s-]+$/g, "").replace(/\s+/g, " ").trim();
    const norm = normalizeWords(cleaned);
    if (cleaned.length < 3 || !norm) return;
    const words = norm.split(" ");
    if (words.length === 1 && (SENTENCE_STARTERS.has(norm) || norm.length < 3)) return;
    if (!found.some((item) => normalizeWords(item) === norm)) found.push(cleaned);
  };
  const capitalized = /(?:\b[dl][’'])?([A-ZÀ-ÖØ-Ý][\p{L}’'.-]+(?:\s+(?:de|du|des|la|le|d[’']|l[’']|von|van|bin|al|el)?\s*[A-ZÀ-ÖØ-Ý0-9][\p{L}0-9’'.-]*){0,4})/gu;
  for (const source of [article.title, article.excerpt ?? ""]) {
    const multi: string[] = [];
    const single: string[] = [];
    for (const match of source.matchAll(capitalized)) {
      let value = match[1].replace(/[’']s$/, "").replace(/^(?:[DdLl]|[Qq]u)[’'](?=\p{Lu})/u, "");
      // Retire un mot de début de phrase capitalisé (« Après Macron » → « Macron »).
      const parts = value.split(/\s+/);
      while (parts.length > 1 && SENTENCE_STARTERS.has(normalizeWords(parts[0]))) parts.shift();
      value = parts.join(" ");
      if (parts.length === 1 && SENTENCE_STARTERS.has(normalizeWords(value))) continue;
      // Mot capitalisé seulement parce qu'il ouvre une phrase (« Défense
      // aérienne… », « Adaptation urbaine… ») : nom commun, sauf s'il réapparaît
      // avec une majuscule ailleurs dans la phrase ou s'il est en capitales.
      const atSentenceStart = (match.index ?? 0) === 0 || /[:.!?«"“—–-]\s*(?:[dl][’'])?$/i.test(source.slice(0, match.index));
      const label = /^\s*:/.test(source.slice((match.index ?? 0) + match[0].length)) || value.includes("-");
      if (parts.length === 1 && value.length < 4 && value !== value.toUpperCase()) continue;
      if (parts.length === 1 && atSentenceStart && !label && value !== value.toUpperCase()) {
        const elsewhere = [...source.matchAll(new RegExp(`(?<![:.!?«"“]\\s*)\\b${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gu"))].some((other) => (other.index ?? 0) !== match.index && (other.index ?? 0) > 0);
        if (!elsewhere) continue;
      }
      (parts.length > 1 ? multi : single).push(value);
    }
    multi.forEach(add);
    single.filter((value) => !GENERIC_SINGLE.has(normalizeWords(value)) || value === value.toUpperCase()).forEach(add);
  }
  for (const tag of (article.tags ?? "").split(",")) {
    const value = tag.trim();
    if (value.length > 3 && !GENERIC_SINGLE.has(normalizeWords(value))) add(value);
  }
  return found.slice(0, 8);
}

/**
 * Nom cité seul (« Macron ») et premier résultat de la recherche qui le
 * contient en entier (« Emmanuel Macron ») : même entité.
 */
export function entityMatchesTopPage(entity: string, pageTitle: string): boolean {
  const entityWords = normalizeWords(entity).split(" ").filter((word) => word.length > 1);
  const pageWords = normalizeWords(pageTitle.replace(/\s*\([^)]*\)\s*$/, "")).split(" ");
  return entityWords.join("").length >= 5 && pageWords.length <= 4 && entityWords.every((word) => pageWords.includes(word));
}

/**
 * Description Wikidata d'une entité nommée (personne, lieu, organisation,
 * œuvre, événement) et non d'une notion (« Air », « Peine », « Logement »).
 */
export function isNamedEntityDescription(description?: string | null): boolean {
  const value = normalizeWords(description ?? "");
  if (!value || /homonymie|disambiguation|notion|concept|terme|mot |phenomene|sentiment|qualite|propriete|element chimique|lettre de l alphabet/.test(value)) return false;
  return /\b(1[0-9]{3}|20[0-9]{2}|ne|nee|homme|femme|politique|president|presidente|ministre|depute|senat|chanteu|chanteur|chanteuse|acteur|actrice|footballeur|joueu[rs]e?|cycliste|athlete|sporti|pilote|entraineur|ecrivain|ecrivaine|journaliste|realisat|musicien|rappeur|artiste|personnalite|roi|reine|prince|princesse|commune|ville|capitale|departement|region|pays|etat|ile|fleuve|riviere|massif|montagne|quartier|province|comte|canton|metropole|village|arrondissement|groupe|entreprise|societe|constructeur|organisation|organisme|institution|agence|parti|club|equipe|federation|festival|monument|chateau|eglise|cathedrale|musee|stade|aeroport|gare|universite|ecole|tour|pont|palais|edition|competition|championnat|tournoi|coupe|course|grand prix|guerre|bataille|election|film|serie|jeu video|album|marque|vehicule|satellite|mission|navire|avion)\b/.test(value);
}

/** Page décrivant un lieu géographique (ville, pays, région, relief…). */
export function isGeographicDescription(description?: string | null): boolean {
  const value = normalizeWords(description ?? "");
  // « homme d'État », « président »… : une personne, pas un lieu.
  if (isPersonDescription(value)) return false;
  return /\b(commune|ville|capitale|departement|region|pays|etat|ile|archipel|fleuve|riviere|lac|massif|montagne|volcan|quartier|province|comte|canton|metropole|village|arrondissement|territoire|continent|desert|peninsule|baie|golfe|mer|ocean)\b/.test(value);
}

function isPersonDescription(normalized: string) {
  return /\b(ne|nee|homme|femme|politique|president|presidente|ministre|depute|chanteu\w*|acteur|actrice|footballeur|joueu\w*|cycliste|athlete|sporti\w*|pilote|entraineur|ecrivain\w*|journaliste|realisat\w*|musicien\w*|rappeur|artiste|personnalite|roi|reine|prince|princesse|entrepreneur|dirigeant\w*|militant\w*|avocat\w*|chef)\b/.test(normalized);
}

/** Page décrivant un bâtiment ou un site (stade, palais, monument…). */
export function isBuildingDescription(description?: string | null): boolean {
  const value = normalizeWords(description ?? "");
  if (isPersonDescription(value)) return false;
  return /\b(monument|chateau|eglise|cathedrale|basilique|musee|stade|arena|aeroport|gare|pont|tour|palais|batiment|edifice|siege|hotel|place|parc|jardin|salle)\b/.test(value);
}

/** Tous les mots significatifs du titre de la page Wikipédia figurent dans l'article. */
export function pageMatchesArticle(pageTitle: string, articleText: string): boolean {
  const title = normalizeWords(pageTitle.replace(/\s*\([^)]*\)\s*$/, ""));
  if (!title) return false;
  const haystack = ` ${normalizeWords(articleText)} `;
  const words = title.split(" ").filter((word) => word.length > 1 && !SENTENCE_STARTERS.has(word));
  if (!words.length) return false;
  return words.every((word) => haystack.includes(` ${word} `));
}

/**
 * L'entité de la page est citée comme nom propre dans le titre ou le chapô :
 * tous ses mots significatifs y figurent et le premier y apparaît avec une
 * majuscule (« Gavarnie », « Lionel Messi »), pas seulement en minuscules
 * (« gaming », « légitime défense ») ni seulement dans les mots-clés.
 */
export function properNounMatch(pageTitle: string, article: { title: string; excerpt?: string | null }): boolean {
  const label = pageTitle.replace(/\s*\([^)]*\)\s*$/, "").trim();
  const text = `${article.title} ${article.excerpt ?? ""}`;
  if (!pageMatchesArticle(label, text)) return false;
  const first = label.split(/[\s'’-]+/).find((word) => word.length > 1 && !SENTENCE_STARTERS.has(normalizeWords(word)));
  if (!first) return false;
  const bare = (word: string) => word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return text.split(/[^\p{L}\p{N}]+/u).some((word) => bare(word) === bare(first) && /^\p{Lu}/u.test(word));
}

/** Mots significatifs du titre de l'article et de ses mots-clés. */
export function articleTerms(article: { title: string; tags?: string | null }): string[] {
  const stop = new Set([...SENTENCE_STARTERS, ..."avec dans pour sans sous vers chez entre apres avant depuis pendant contre selon cette sont etre avoir fait faire plus moins alors ainsi comme mais donc encore aussi tres trop quand comment pourquoi elle elles nous vous fois veut peut doit dont ceux celle celui est ont the and for with from that this what into over".split(" ")]);
  const words = [cleanArticleTitleForImageSearch(article.title), (article.tags ?? "").replace(/,/g, " ")].join(" ");
  return [...new Set(normalizeWords(words).split(" ").filter((word) => word.length > 3 && !stop.has(word)))];
}

export type MediaRow = {
  id?: string | null; original_provider?: string | null; original_source_url?: string | null; title?: string | null; alt_text?: string | null;
  credit?: string | null; copyright_notice?: string | null; width?: number | null; height?: number | null; sha256_hash?: string | null;
  storage_key_article?: string | null; public_url_article?: string | null; rights_status?: string | null;
};

/**
 * Droits vérifiés d'une photo déjà en base : la licence, son adresse
 * creativecommons.org, l'auteur et la page source doivent être connus et la
 * licence doit permettre l'usage commercial et le recadrage.
 */
export function verifiedRights(media: MediaRow | null | undefined, sourcePage?: string | null): { verified: boolean; license?: string; reason: string } {
  if (!media) return { verified: false, reason: "AUCUN_MEDIA" };
  const provider = (media.original_provider ?? "").toLowerCase();
  if (provider === EDITORIAL_VISUAL_PROVIDER) return { verified: true, license: "creation-bobo-news", reason: "CREATION_BOBO_NEWS" };
  if (!["openverse", "wikimedia-commons", "article-source", "pexels"].includes(provider)) return { verified: false, reason: `SOURCE_SANS_LICENCE:${provider || "inconnue"}` };
  const parts = (media.copyright_notice ?? "").split("|").map((part) => part.trim()).filter(Boolean);
  const licenseUrl = parts.find((part) => /^https?:\/\/(www\.)?creativecommons\.org\//i.test(part))?.replace(/^http:/i, "https:");
  const license = parts.find((part) => !/^https?:/i.test(part)) ?? "";
  const page = sourcePage && /^https:\/\//.test(sourcePage) ? sourcePage : parts.find((part) => /^https:\/\//.test(part) && !/creativecommons\.org/i.test(part));
  const creator = (media.credit ?? "").replace(/\s*\(.*$/, "").replace(/\s*\/\s*Wikimedia Commons.*$/i, "").replace(/\s*·.*$/, "").trim();
  if (!license) return { verified: false, reason: "LICENCE_ABSENTE" };
  if (/\b(nc|nd)\b/i.test(license.replace(/[_\s]+/g, "-"))) return { verified: false, license, reason: "LICENCE_NON_COMMERCIALE_OU_SANS_MODIFICATION" };
  const ok = hasReusableLicense({ provider: provider as ImageCandidate["provider"], license, licenseUrl, creator, sourcePageUrl: page ?? "" });
  return ok ? { verified: true, license, reason: "LICENCE_VERIFIEE" } : { verified: false, license, reason: !licenseUrl ? "URL_LICENCE_ABSENTE" : !page ? "PAGE_SOURCE_ABSENTE" : !creator ? "AUTEUR_ABSENT" : "LICENCE_NON_RECONNUE" };
}

/**
 * Score de pertinence photographique (0-100) :
 *   pertinence du sujet 0-60 (20 par mot du sujet retrouvé autour de la photo,
 *   ou 60 pour la photo de la page Wikipédia d'une entité citée), droits
 *   vérifiés 20, haute définition 20 ; doublon -20 ; pas de photo ou lien
 *   cassé : 0.
 */
export function photoScore(input: { hasPhoto: boolean; broken?: boolean; relevance: number; entityMatch?: boolean; rightsVerified: boolean; hd: boolean; duplicate?: boolean }): number {
  if (!input.hasPhoto || input.broken) return 0;
  const relevance = input.entityMatch ? 60 : Math.min(3, Math.max(0, input.relevance)) * 20;
  const score = relevance + (input.rightsVerified ? 20 : 0) + (input.hd ? 20 : 0) - (input.duplicate ? 20 : 0);
  return Math.max(0, Math.min(100, score));
}

export function licenseLabel(license: string): string {
  const value = license.trim();
  if (/^cc0/i.test(value)) return "CC0";
  if (/^pdm|public/i.test(value)) return "Domaine public";
  const match = value.toLowerCase().replace(/^cc[-\s]?/, "").match(/^(by(?:-sa)?)(?:[-\s]?([1-4]\.0))?/);
  return match ? `CC ${match[1].toUpperCase()}${match[2] ? ` ${match[2]}` : ""}` : value;
}

/* ------------------------------------------------------------------ */
/* Schéma et état                                                      */
/* ------------------------------------------------------------------ */

let schemaReady: Promise<void> | undefined;
export function ensureRetrofitSchema(db: D1Database) {
  schemaReady ??= (async () => {
    await db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS photo_retrofit_items (
        article_id INTEGER PRIMARY KEY,
        slug TEXT, title TEXT, category TEXT,
        state TEXT NOT NULL DEFAULT 'pending',
        issues TEXT,
        score_before INTEGER, score_after INTEGER,
        rights_before TEXT, rights_after TEXT,
        had_photo_before INTEGER, has_photo_after INTEGER,
        license_after TEXT, provider_after TEXT, source_page_after TEXT,
        old_json TEXT, new_json TEXT,
        attempts INTEGER NOT NULL DEFAULT 0, error TEXT, trace TEXT,
        batch_no INTEGER, audited_at TEXT, processed_at TEXT, rolled_back_at TEXT
      )`),
      db.prepare("CREATE INDEX IF NOT EXISTS idx_photo_retrofit_state ON photo_retrofit_items(state, article_id)"),
      db.prepare("CREATE TABLE IF NOT EXISTS photo_retrofit_state (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)"),
    ]);
  })().catch((error) => { schemaReady = undefined; throw error; });
  return schemaReady;
}

async function getState(db: D1Database, key: string) {
  return (await db.prepare("SELECT value FROM photo_retrofit_state WHERE key = ?").bind(key).first<{ value: string }>())?.value ?? null;
}
async function setState(db: D1Database, key: string, value: string) {
  await db.prepare("INSERT INTO photo_retrofit_state (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP").bind(key, value).run();
}
async function incrementState(db: D1Database, key: string, by = 1) {
  await db.prepare("INSERT INTO photo_retrofit_state (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = CAST(COALESCE(value, '0') AS INTEGER) + ?, updated_at = CURRENT_TIMESTAMP").bind(key, String(by), by).run();
}

/** Un seul traitement à la fois (bail de 15 min, repris automatiquement s'il expire). */
/** Files parallèles : chacune a sa propre limite de requêtes par exécution. */
export const RETROFIT_SHARDS = 3;
const leaseKey = (shard: number) => (shard === 0 ? "lease" : `lease:${shard}`);

async function acquireLease(db: D1Database, owner: string, key = "lease") {
  const expires = new Date(Date.now() + 3 * 60_000).toISOString();
  const result = await db.prepare(`INSERT INTO photo_retrofit_state (key, value, updated_at) VALUES ('${key}', ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
    WHERE photo_retrofit_state.value IS NULL OR photo_retrofit_state.value = '' OR substr(photo_retrofit_state.value, 1, 24) <= ?`).bind(`${expires}|${owner}`, new Date().toISOString()).run();
  return (result.meta.changes ?? 0) > 0;
}
async function releaseLease(db: D1Database, owner: string, key = "lease") {
  await db.prepare("UPDATE photo_retrofit_state SET value = '' WHERE key = ? AND value LIKE ?").bind(key, `%|${owner}`).run();
}

/** Inscrit tous les articles publiés (y compris les futurs) dans le suivi. */
export async function enrollPublished(db: D1Database) {
  const result = await db.prepare(`INSERT OR IGNORE INTO photo_retrofit_items (article_id, slug, title, category, state)
    SELECT id, slug, title, category, 'pending' FROM article_drafts WHERE status = 'published'`).run();
  return result.meta.changes ?? 0;
}

/* ------------------------------------------------------------------ */
/* Recherche gratuite                                                  */
/* ------------------------------------------------------------------ */

type Counter = { n: number; ext: number };
function spendFetch(counter: Counter, count = 1) {
  if (counter.ext + count > EXTERNAL_FETCH_BUDGET) throw new Error("SUBREQUEST_BUDGET");
  counter.ext += count; counter.n += count;
}
/** A : entité citée ; B : archive citant le sujet (relecture visuelle) ; C : photo de contexte (lieu, institution). */
type Tier = "A" | "B" | "C";
type ScoredCandidate = ImageCandidate & { relevance: number; entityMatch: boolean; tier: Tier; caption: string; alt: string; label?: string;
  /** Note v5 et métadonnées de traçabilité (date de prise de vue, entités, requête). */
  v5?: { score: PhotoScore; takenAt?: string | null; entities: string[]; query?: string; description?: string } };

async function getJson<T>(url: URL | string, counter: Counter): Promise<T> {
  return await fetchCatalogue(String(url), () => spendFetch(counter)) as T;
}

function stripHtml(value?: string) {
  return (value ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim().slice(0, 140);
}

type CommonsInfo = { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string; width?: number; height?: number; mime?: string; descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }> };

function commonsCandidate(file: CommonsInfo, extra: { title: string; tier: Tier; entityMatch: boolean; relevance: number; caption: string; alt: string; position: number; label?: string }): ScoredCandidate | null {
  const info = file.imageinfo?.[0];
  const imageUrl = info?.thumburl ?? info?.url;
  if (!imageUrl || !info?.width || !info?.height || !/^https:\/\//.test(imageUrl)) return null;
  if (info.mime && !/jpe?g|webp/i.test(info.mime)) return null; // photos uniquement (pas de logo PNG/SVG)
  const artist = stripHtml(info.extmetadata?.Artist?.value);
  const license = stripHtml(info.extmetadata?.LicenseShortName?.value);
  const licenseUrl = stripHtml(info.extmetadata?.LicenseUrl?.value).replace(/^http:/, "https:").replace(/^\/\//, "https://");
  const sourcePageUrl = info.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent((file.title ?? "").replace(/ /g, "_"))}`;
  const normalizedLicense = license.toLowerCase().replace(/\s+/g, "-");
  return {
    title: extra.title, imageUrl, thumbnailUrl: info.url ?? imageUrl, sourcePageUrl, sourceDomain: "commons.wikimedia.org", sourceName: "Wikimedia Commons",
    width: Number(info.width), height: Number(info.height), provider: "wikimedia-commons", providerPosition: extra.position,
    creator: artist || undefined, license: normalizedLicense, licenseUrl,
    copyrightNotice: [normalizedLicense, licenseUrl, sourcePageUrl].filter(Boolean).join(" | "),
    credit: `${artist || "Auteur inconnu"} / Wikimedia Commons (${licenseLabel(license)})`,
    relevance: extra.relevance, entityMatch: extra.entityMatch, tier: extra.tier, caption: extra.caption, alt: extra.alt, label: extra.label,
  };
}

async function commonsInfo(files: string[], counter: Counter): Promise<Map<string, CommonsInfo>> {
  if (!files.length) return new Map();
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({ action: "query", titles: files.map((file) => `File:${file}`).join("|"), prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl", iiurlwidth: "1600", format: "json", origin: "*" }).toString();
  const data = await getJson<{ query?: { pages?: Record<string, CommonsInfo> } }>(url, counter);
  return new Map(Object.values(data.query?.pages ?? {}).map((page) => [normalizeWords((page.title ?? "").replace(/^(File|Fichier):/i, "")), page]));
}

/**
 * Niveau A : photo principale de la page Wikipédia (fr) d'une entité citée
 * dans le titre ou le chapô. La page n'est retenue que si son nom figure
 * mot pour mot dans l'article (pas de rapprochement hasardeux).
 */
async function wikipediaEntityCandidates(env: RetrofitEnv, article: RetrofitArticle, counter: Counter): Promise<ScoredCandidate[]> {
  const terms = articleTerms(article);
  const pages: Array<{ title: string; image: string; entity: string; order: number }> = [];
  const entities = entityCandidates(article).slice(0, 3);
  for (const [index, entity] of entities.entries()) {
    const url = new URL("https://fr.wikipedia.org/w/api.php");
    url.search = new URLSearchParams({ action: "query", generator: "search", gsrsearch: entity, gsrlimit: "3", prop: "pageimages|description", piprop: "name", format: "json", origin: "*" }).toString();
    try {
      const data = await getJson<{ query?: { pages?: Record<string, { title?: string; index?: number; pageimage?: string; description?: string }> } }>(url, counter);
      const hits = Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
      for (const [position, hit] of hits.entries()) {
        if (!hit.title || !hit.pageimage || /\.(svg|png|gif|tiff?)$/i.test(hit.pageimage)) continue;
        const named = isNamedEntityDescription(hit.description);
        // Entité nommée seulement (une page « notion » a une image d'illustration
        // arbitraire), citée comme nom propre dans le titre ou le chapô, ou
        // premier résultat complétant le nom cité (« Macron » → « Emmanuel Macron »).
        if (!named) continue;
        // Jamais une photo choisie seulement parce qu'elle montre un lieu cité :
        // villes, pays, régions… sont exclus ; un bâtiment ou un site n'est retenu
        // que s'il est le sujet nommé dans le titre.
        if (isGeographicDescription(hit.description)) continue;
        if (isBuildingDescription(hit.description) && !properNounMatch(hit.title, { ...article, excerpt: null })) continue;
        if (!properNounMatch(hit.title, article) && !(position === 0 && entityMatchesTopPage(entity, hit.title))) continue;
        if (!pages.some((page) => page.image === hit.pageimage)) pages.push({ title: hit.title, image: hit.pageimage, entity, order: index });
        break; // meilleure page pour cette entité
      }
    } catch (error) {
      if (isTransientError(String(error))) throw error;
    }
    if (pages.length >= 3) break;
  }
  if (!pages.length) return [];
  // Plusieurs photos de la même personnalité ou du même lieu (celles dont le
  // nom de fichier la cite), alternées : pas toujours le même portrait.
  const details = await wikiPages(pages.map((page) => page.title), counter, true).catch(() => new Map<string, WikiPage>());
  const files: Array<{ page: typeof pages[number]; file: string }> = [];
  for (const page of pages) {
    const label = page.title.replace(/\s*\([^)]*\)\s*$/, "");
    const extra = (details.get(page.title)?.images ?? []).map((image) => (image.title ?? "").replace(/^(Fichier|File):/i, "").replace(/_/g, " "))
      .filter((name) => isPhotoFile(name) && fileNamesPlace(name, label));
    const names = [page.image.replace(/_/g, " "), ...extra].filter((name, index, list) => list.indexOf(name) === index);
    const start = rotationIndex(`${article.id}:${page.title}`, names.length);
    for (const name of [page.image.replace(/_/g, " "), ...names.slice(start), ...names.slice(0, start)].filter((name, index, list) => list.indexOf(name) === index).slice(0, 6)) files.push({ page, file: name });
  }
  const infos = await commonsInfo(files.slice(0, 30).map((item) => item.file), counter);
  const candidates = files.flatMap(({ page, file }, position) => {
    const info = infos.get(normalizeWords(file));
    if (!info) return []; // image locale de Wikipédia (souvent non libre) : exclue
    const pageWords = normalizeWords(page.title).split(" ");
    const relevance = terms.filter((term) => pageWords.includes(term)).length;
    const label = page.title.replace(/\s*\([^)]*\)\s*$/, "");
    const candidate = commonsCandidate(info, {
      title: `${page.title} ${file}`, tier: "A", entityMatch: true, relevance: Math.max(relevance, 1), position: page.order * 10 + position + 1, label,
      caption: `${label} (photo d'archives)`,
      alt: `${label}, photo d'archives illustrant l'article « ${article.title} »`.slice(0, 250),
    });
    return candidate ? [candidate] : [];
  });
  return rankByUsage(env, article, candidates);
}

/**
 * Moteur v5 : entités résolues (Wikidata), requêtes multilingues, note sur
 * 100 (seuil 75), droits vérifiés en prérequis. Voir photo-engine.ts.
 */
async function v5Candidates(env: RetrofitEnv, article: RetrofitArticle, counter: Counter, trace: string[]): Promise<ScoredCandidate[]> {
  const fetcher = async (url: string) => getJson<unknown>(url, counter);
  const result = await findScoredPhotos({ id: article.id, title: article.title, excerpt: article.excerpt, content: article.content, tags: article.tags, category: article.category, publishedAt: article.published_at }, fetcher, { maxQueries: 5 });
  trace.push(...result.trace.map((line) => line.slice(0, 120)));
  if (Object.keys(result.rejectedCount).length) trace.push(`rejets: ${Object.entries(result.rejectedCount).map(([key, n]) => `${key}×${n}`).join(", ")}`);
  const entities = result.entities.map((entity) => `${entity.title} (${entity.qid})`);
  const candidates = result.ranked.map(({ candidate, score }, position): ScoredCandidate => {
    const subject = result.entities[0]?.title ?? candidate.title;
    // Entité vérifiée par Wikidata (« depicts ») ou événement reconnu : niveau A ; sinon B (relecture visuelle obligatoire).
    const tier: Tier = score.breakdown.entity === 30 && ((candidate.depicts ?? []).length > 0 || score.breakdown.event >= 16) ? "A" : "B";
    const caption = score.label ? `${score.label} · ${subject}` : subject;
    return {
      ...candidate, providerPosition: position + 1, relevance: 3, entityMatch: true, tier, label: subject,
      caption: caption.slice(0, 200),
      alt: `${score.label ? `${score.label} : ` : ""}${(candidate.description || candidate.title).replace(/\s+/g, " ").slice(0, 160)}`.slice(0, 250),
      v5: { score, takenAt: candidate.takenAt, entities, query: candidate.query, description: candidate.description },
    };
  });
  return rankByUsage(env, article, candidates);
}

/** Photo (pas logo, carte, drapeau, signature, blason). */
export function isPhotoFile(fileName: string): boolean {
  return /\.(jpe?g|webp)$/i.test(fileName) && !/(logo|flag|drapeau|carte|\bmap\b|locator|blason|armoiries|coat of arms|signature|seal|sceau|icon|diagram|sch[ée]ma)/i.test(fileName);
}

/** Moins utilisées d'abord, puis ordre de préférence. */
async function rankByUsage(env: RetrofitEnv, article: RetrofitArticle, candidates: ScoredCandidate[]) {
  // Une seule requête pour tous les candidats (lectures D1 limitées).
  const urls = [...new Set(candidates.map((candidate) => candidate.imageUrl))].slice(0, 90);
  const usage = new Map<string, number>();
  if (urls.length) {
    const rows = (await env.DB.prepare(`SELECT m.original_source_url AS u, COUNT(*) AS n FROM media_assets m JOIN article_drafts a ON a.featured_image_media_id = m.id
      WHERE m.original_source_url IN (${urls.map(() => "?").join(",")}) AND a.status = 'published' AND a.id != ? GROUP BY m.original_source_url`)
      .bind(...urls, article.id).all<{ u: string; n: number }>()).results ?? [];
    for (const row of rows) usage.set(row.u, row.n);
  }
  return candidates.sort((a, b) => ((usage.get(a.imageUrl) ?? 0) - (usage.get(b.imageUrl) ?? 0)) || a.providerPosition - b.providerPosition);
}

type WikiPage = { title?: string; pageimage?: string; images?: Array<{ title?: string }>; missing?: string };

/** Pages Wikipédia (fr) par titre exact : image principale et fichiers de la page. */
async function wikiPages(titles: string[], counter: Counter, withImages: boolean): Promise<Map<string, WikiPage>> {
  const url = new URL("https://fr.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({ action: "query", titles: titles.join("|"), prop: withImages ? "pageimages|images" : "pageimages", piprop: "name", imlimit: "300", redirects: "1", format: "json", origin: "*" }).toString();
  const data = await getJson<{ query?: { pages?: Record<string, WikiPage>; redirects?: Array<{ from: string; to: string }>; normalized?: Array<{ from: string; to: string }> } }>(url, counter);
  const byTitle = new Map(Object.values(data.query?.pages ?? {}).filter((page) => !("missing" in page)).map((page) => [page.title ?? "", page]));
  const alias = new Map([...(data.query?.normalized ?? []), ...(data.query?.redirects ?? [])].map((item) => [item.from, item.to]));
  const resolved = new Map<string, WikiPage>();
  for (const title of titles) {
    let target = title;
    for (let i = 0; i < 3 && alias.has(target); i++) target = alias.get(target)!;
    const page = byTitle.get(target);
    if (page) resolved.set(title, page);
  }
  return resolved;
}

/** Le nom du fichier cite le lieu (« Palais Bourbon - hémicycle.jpg »). */
export function fileNamesPlace(fileName: string, label: string): boolean {
  const name = ` ${normalizeWords(fileName)} `;
  const words = normalizeWords(label).split(" ").filter((word) => word.length > 2 && !SENTENCE_STARTERS.has(word));
  return words.length > 0 && words.every((word) => name.includes(` ${word} `));
}

/** Niveau A : photo principale de la page de la sélection nationale citée (sport). */
async function nationalTeamCandidates(env: RetrofitEnv, article: RetrofitArticle, counter: Counter): Promise<ScoredCandidate[]> {
  const teams = nationalTeamPages(article);
  if (!teams.length) return [];
  const pages = await wikiPages(teams.map((team) => team.page), counter, true);
  const files: Array<{ team: typeof teams[number]; file: string }> = [];
  for (const team of teams) {
    const page = pages.get(team.page);
    if (!page) continue;
    // Photos de la page de la sélection (équipe, joueurs, supporters) ; pas les
    // logos ni les photos anciennes.
    const names = [page.pageimage ?? "", ...(page.images ?? []).map((image) => (image.title ?? "").replace(/^(Fichier|File):/i, ""))]
      .map((name) => name.replace(/_/g, " ")).filter((name, index, list) => name && list.indexOf(name) === index && isPhotoFile(name) && !/(1[0-9]{3}|200[0-9])/.test(name));
    const start = rotationIndex(`${article.id}:${team.page}`, names.length);
    for (const name of [...names.slice(start), ...names.slice(0, start)].slice(0, 8)) files.push({ team, file: name });
  }
  if (!files.length) return [];
  const infos = await commonsInfo(files.map((item) => item.file), counter);
  const candidates = files.flatMap(({ team, file }, position) => {
    const info = infos.get(normalizeWords(file));
    if (!info) return [];
    const candidate = commonsCandidate(info, {
      title: `${team.page} ${file}`, tier: "A", entityMatch: true, relevance: 2, position: position + 1, label: team.label,
      caption: `${team.label} (photo d'archives)`,
      alt: `${team.label}, photo d'archives illustrant l'article « ${article.title} »`.slice(0, 250),
    });
    return candidate ? [candidate] : [];
  });
  return rankByUsage(env, article, candidates);
}

/**
 * Niveau C : photo de contexte — lieu ou institution liés au sujet (palais de
 * justice, Parlement, capitale du pays cité, stade...). Publiée comme « photo
 * d'illustration », alternée entre articles, jamais présentée comme une photo
 * de l'événement.
 */
async function contextualCandidates(env: RetrofitEnv, article: RetrofitArticle, counter: Counter): Promise<ScoredCandidate[]> {
  const titles = contextualPages(article).slice(0, 5);
  if (!titles.length) return [];
  const pages = await wikiPages(titles, counter, true);
  const files: Array<{ file: string; label: string; order: number }> = [];
  for (const [order, title] of titles.entries()) {
    const page = pages.get(title);
    if (!page) continue;
    const label = (page.title ?? title).replace(/\s*\([^)]*\)\s*$/, "");
    const names = [page.pageimage ?? "", ...(page.images ?? []).map((image) => (image.title ?? "").replace(/^(Fichier|File):/i, ""))]
      .map((name) => name.replace(/_/g, " ")).filter((name, index, list) => name && list.indexOf(name) === index && isContextualPhotoFile(name))
      // Image principale, ou fichier dont le nom cite le lieu : pas les portraits
      // de personnalités ni les illustrations annexes de la page.
      .filter((name) => name === (page.pageimage ?? "").replace(/_/g, " ") || fileNamesPlace(name, label));
    // Rotation selon l'article : deux articles proches n'auront pas la même photo.
    const start = rotationIndex(`${article.id}:${title}`, names.length);
    for (const name of [...names.slice(start), ...names.slice(0, start)].slice(0, 6)) files.push({ file: name, label, order });
  }
  if (!files.length) return [];
  const infos = await commonsInfo(files.slice(0, 40).map((item) => item.file), counter);
  const candidates = files.flatMap(({ file, label, order }, position) => {
    const info = infos.get(normalizeWords(file));
    if (!info) return [];
    const candidate = commonsCandidate(info, {
      title: `${label} ${file}`, tier: "C", entityMatch: false, relevance: 1, position: order * 10 + position + 1, label,
      caption: `Photo d'illustration : ${label}`,
      alt: `Photo d'illustration : ${label} (en lien avec l'article « ${article.title} »)`.slice(0, 250),
    });
    return candidate ? [candidate] : [];
  });
  // Photos les moins utilisées d'abord (aucune réutilisation systématique).
  return rankByUsage(env, article, candidates);
}

/** Niveau B : archives Wikimedia Commons dont le titre cite le sujet. */
async function commonsSearchCandidates(article: RetrofitArticle, counter: Counter): Promise<ScoredCandidate[]> {
  const terms = articleTerms(article);
  const query = (entityCandidates(article)[0] ?? cleanArticleTitleForImageSearch(article.title).split(" ").slice(0, 5).join(" ")).trim();
  if (!query) return [];
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({ action: "query", generator: "search", gsrsearch: `${query} filetype:bitmap`, gsrnamespace: "6", gsrlimit: "8", prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl", iiurlwidth: "1600", format: "json", origin: "*" }).toString();
  const data = await getJson<{ query?: { pages?: Record<string, CommonsInfo & { index?: number }> } }>(url, counter);
  return Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).flatMap((page, index) => {
    const fileName = (page.title ?? "").replace(/^File:/i, "").replace(/\.[a-z]+$/i, "");
    const relevance = relevanceOf({ title: fileName, sourcePageUrl: "", imageUrl: "" }, terms);
    const candidate = commonsCandidate(page, {
      title: fileName, tier: "B", entityMatch: false, relevance, position: index + 1,
      caption: `${fileName.replace(/[_-]+/g, " ").slice(0, 120)} (photo d'archives, illustration)`,
      alt: `Photo d'archives : ${fileName.replace(/[_-]+/g, " ").slice(0, 160)}`,
    });
    return candidate ? [candidate] : [];
  });
}

/** Niveau B : Openverse, licences autorisant l'usage commercial et la modification. */
async function openverseCandidates(db: D1Database, article: RetrofitArticle, counter: Counter): Promise<ScoredCandidate[]> {
  const day = new Date().toISOString().slice(0, 10);
  const used = Number(await getState(db, `openverse:${day}`) ?? 0);
  if (used >= OPENVERSE_DAILY_LIMIT) return [];
  const pausedUntil = await getState(db, "openverse:paused_until");
  if (pausedUntil && pausedUntil > new Date().toISOString()) return [];
  await incrementState(db, `openverse:${day}`);
  const terms = articleTerms(article);
  const query = (entityCandidates(article)[0] ?? cleanArticleTitleForImageSearch(article.title).split(" ").slice(0, 4).join(" ")).trim();
  const url = new URL("https://api.openverse.org/v1/images/");
  url.search = new URLSearchParams({ q: query, license_type: "commercial,modification", category: "photograph", page_size: "20", mature: "false" }).toString();
  type OpenverseResult = { title?: string; url?: string; thumbnail?: string; width?: number; height?: number; foreign_landing_url?: string; creator?: string; license?: string; license_version?: string; license_url?: string };
  let data: { results?: OpenverseResult[] };
  try { data = await getJson<{ results?: OpenverseResult[] }>(url, counter); }
  catch (error) {
    // Quota anonyme Openverse : source facultative, mise en pause une heure.
    if (/HTTP_429/.test(String(error))) { await setState(db, "openverse:paused_until", new Date(Date.now() + 60 * 60_000).toISOString()); return []; }
    throw error;
  }
  return (data.results ?? []).flatMap((item, index): ScoredCandidate[] => {
    if (!item.url || !/^https:\/\//.test(item.url)) return [];
    let sourceDomain = "";
    try { sourceDomain = new URL(item.url).hostname; } catch { return []; }
    const relevance = relevanceOf({ title: item.title ?? "", sourcePageUrl: item.foreign_landing_url ?? "", imageUrl: "" }, terms);
    const license = item.license ?? "";
    return [{
      title: item.title ?? query, imageUrl: item.url, thumbnailUrl: item.thumbnail ?? item.url, sourcePageUrl: item.foreign_landing_url ?? item.url, sourceDomain, sourceName: "Openverse",
      width: Number(item.width ?? 0), height: Number(item.height ?? 0), provider: "openverse", providerPosition: index + 1,
      creator: item.creator, license, licenseUrl: item.license_url,
      copyrightNotice: [license, item.license_url, item.foreign_landing_url].filter(Boolean).join(" | "),
      credit: `${item.creator ?? "Auteur inconnu"} / Openverse (${licenseLabel(`${license}${item.license_version ? `-${item.license_version}` : ""}`)})`,
      relevance, entityMatch: false, tier: "B",
      caption: `${(item.title ?? query).slice(0, 120)} (photo d'archives, illustration)`,
      alt: `Photo d'archives : ${(item.title ?? query).slice(0, 160)}`,
    }];
  });
}

function decodeBase64(text: string) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Recadrage 16:9 centré sur le sujet + signature Bobo News (logo en bas à
 * gauche, rubrique en bas à droite) en une seule transformation Cloudflare
 * Images (quota gratuit), WebP 1200×675.
 */
type Gravity = NonNullable<ImageTransform["gravity"]>;
/**
 * Cadrage 16:9. Photo haute : autour du visage. Photo un peu plus haute que 16:9 (4:3, 3:2) : on retire surtout du bas,
 * car le cadrage automatique coupait des têtes. Photo plus large que 16:9 : rien n'est retiré en hauteur, cadrage automatique.
 */
export function cropGravities(width: number, height: number): [Gravity, Gravity] {
  const ratio = width / height;
  if (ratio < 1.3) return ["face", { x: 0.5, y: 0.22, mode: "remainder" }];
  return ratio < 16 / 9 ? [{ x: 0.5, y: 0.15, mode: "remainder" }, "center"] : ["auto", "center"];
}

/** Même cadrage, sans notre signature : le contrôleur refuse tout logo de média, y compris le nôtre. */
export async function renderReviewCrop(images: ImagesBinding, image: DownloadedImage): Promise<{ bytes: ArrayBuffer; mimeType: string }> {
  // Même gravité que la version publiée : on contrôle ce que le lecteur verra.
  const info = await images.info(new Response(image.bytes).body!);
  const gravity = "width" in info ? cropGravities(info.width, info.height)[0] : "auto";
  const output = await images.input(new Response(image.bytes).body!).transform({ width: 1200, height: 675, fit: "cover", gravity }).output({ format: "image/jpeg", quality: 82 });
  return { bytes: await output.response().arrayBuffer(), mimeType: "image/jpeg" };
}

export async function renderBrandedCrop(images: ImagesBinding, image: DownloadedImage, category: string | null | undefined): Promise<DownloadedImage> {
  const info = await images.info(new Response(image.bytes).body!);
  if (!("width" in info) || info.width < 1200 || info.height < 675) throw new Error("PHOTO_ORIGINAL_NOT_HD");
  const gravities = cropGravities(info.width, info.height);
  const badge = BRAND_CATEGORY_BADGES[brandCategorySlug(category)];
  let bytes: ArrayBuffer | null = null;
  for (const gravity of gravities) {
    try {
      const transformed = await images.input(new Response(image.bytes).body!)
        .transform({ width: BRAND_WIDTH, height: BRAND_HEIGHT, fit: "cover", gravity })
        .draw(new Response(decodeBase64(BRAND_LOGO_BADGE.png)).body!, { bottom: PHOTO_BRAND.logoBottom, left: PHOTO_BRAND.logoLeft })
        .draw(new Response(decodeBase64(badge.png)).body!, { bottom: PHOTO_BRAND.categoryBottom, right: PHOTO_BRAND.categoryRight })
        .output({ format: "image/webp", quality: 84 });
      bytes = await transformed.response().arrayBuffer();
      if (bytes.byteLength) break;
    } catch { bytes = null; }
  }
  if (!bytes || !bytes.byteLength) throw new Error("IMAGE_PROCESSING_FAILED");
  return { bytes, mimeType: "image/webp", extension: "webp", width: BRAND_WIDTH, height: BRAND_HEIGHT, sha256: await hashBytes(bytes), sizeBytes: bytes.byteLength };
}

/* ------------------------------------------------------------------ */
/* Traitement d'un article                                             */
/* ------------------------------------------------------------------ */

type RetrofitArticle = {
  id: number; slug: string; title: string; excerpt?: string | null; tags?: string | null; category?: string | null; content?: string | null; published_at?: string | null;
  image_url?: string | null; featured_image_url?: string | null; featured_image_media_id?: string | null; image_alt?: string | null; image_credit?: string | null;
  image_source?: string | null; image_kind?: string | null; image_source_url?: string | null; image_source_page?: string | null; image_strategy?: string | null;
  image_status?: string | null; image_query?: string | null; image_search_status?: string | null; image_search_provider?: string | null;
};

const OLD_FIELDS = ["image_url", "featured_image_url", "featured_image_media_id", "image_alt", "image_credit", "image_source", "image_kind", "image_source_url", "image_source_page", "image_strategy", "image_status", "image_query", "image_search_status", "image_search_provider"] as const;

function storageKeyFromUrl(publicBase: string | undefined, url: string | null | undefined) {
  if (!publicBase || !url) return null;
  const base = publicBase.replace(/\/$/, "") + "/";
  return url.startsWith(base) ? decodeURIComponent(url.slice(base.length)) : null;
}

type Audit = { hasPhoto: boolean; broken: boolean; rights: ReturnType<typeof verifiedRights>; relevance: number; hd: boolean; duplicate: boolean; score: number; issues: string[]; media: MediaRow | null };

async function auditCurrent(env: RetrofitEnv, article: RetrofitArticle, counter: Counter): Promise<Audit> {
  const media = article.featured_image_media_id
    ? await env.DB.prepare("SELECT id, original_provider, original_source_url, title, alt_text, credit, copyright_notice, width, height, sha256_hash, storage_key_article, public_url_article, rights_status FROM media_assets WHERE id = ?").bind(article.featured_image_media_id).first<MediaRow>()
    : null;
  const issues: string[] = [];
  const url = article.image_url || article.featured_image_url;
  const isEditorial = (media?.original_provider ?? "") === EDITORIAL_VISUAL_PROVIDER || article.image_kind === "editorial";
  const hasPhoto = Boolean(url) && !isEditorial;
  if (!url) issues.push("SANS_IMAGE");
  else if (isEditorial) issues.push("VISUEL_TYPOGRAPHIQUE_SANS_PHOTO");
  let broken = false;
  if (url) {
    const key = storageKeyFromUrl(env.MEDIA_PUBLIC_URL, url);
    try {
      if (key && env.MEDIA_BUCKET) { counter.n++; broken = !(await env.MEDIA_BUCKET.head(key)); }
      else if (!key) { spendFetch(counter); const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(8000) }); broken = !response.ok; }
    } catch { broken = true; }
    if (broken) issues.push("LIEN_CASSE");
  }
  const rights = verifiedRights(media, article.image_source_page);
  if (hasPhoto && !rights.verified) issues.push(`DROITS_NON_VERIFIES:${rights.reason}`);
  const terms = articleTerms(article);
  const relevance = hasPhoto && media ? relevanceOf({ title: `${media.title ?? ""}`, sourcePageUrl: article.image_source_page ?? "", imageUrl: media.original_source_url ?? "" }, terms) : 0;
  if (hasPhoto && relevance < 2) issues.push(relevance === 0 ? "PHOTO_GENERIQUE_OU_SANS_RAPPORT" : "PERTINENCE_FAIBLE");
  const hd = Boolean(media && Number(media.width) >= 1200 && Number(media.height) >= 675);
  if (hasPhoto && !hd) issues.push("RESOLUTION_INSUFFISANTE");
  let duplicate = false;
  if (hasPhoto && media?.id) {
    const other = await env.DB.prepare(`SELECT a.id FROM article_drafts a LEFT JOIN media_assets m ON m.id = a.featured_image_media_id
      WHERE a.status = 'published' AND a.id < ? AND (a.featured_image_media_id = ? OR (? IS NOT NULL AND m.sha256_hash = ?)) LIMIT 1`).bind(article.id, media.id, media.sha256_hash ?? null, media.sha256_hash ?? null).first();
    duplicate = Boolean(other);
    if (duplicate) issues.push("PHOTO_DUPLIQUEE");
  }
  const score = photoScore({ hasPhoto, broken, relevance, rightsVerified: rights.verified, hd, duplicate });
  return { hasPhoto, broken, rights, relevance, hd, duplicate, score, issues, media };
}

export async function findReplacement(env: RetrofitEnv, article: RetrofitArticle, audit: Pick<Audit, "score" | "rights" | "broken" | "duplicate">, counter: Counter, trace: string[], options: { contextual?: boolean; only?: string[] } = {}) {
  const legacy = (env.PHOTO_ENGINE ?? PHOTO_ENGINE_VERSION).toLowerCase() === "legacy";
  const providers: Array<[string, () => Promise<ScoredCandidate[]>]> = legacy ? [] : [["v5", () => v5Candidates(env, article, counter, trace)]];
  if (legacy) providers.push(
    ["wikipedia", () => wikipediaEntityCandidates(env, article, counter)],
    ["selection", () => nationalTeamCandidates(env, article, counter)],
    ["commons", () => commonsSearchCandidates(article, counter)],
    ["openverse", () => openverseCandidates(env.DB, article, counter)],
  );
  // Photo de contexte (lieu, institution) : ancien moteur et demande explicite seulement,
  // elle peut tromper le lecteur (stade d'un autre match).
  if (legacy && options.contextual === true) providers.push(["contexte", () => contextualCandidates(env, article, counter)]);
  let visualChecks = 0;
  for (const [name, search] of providers) {
    if (options.only && !options.only.includes(name) && !(name === "v5" && !legacy)) continue;
    // Les archives de niveau B exigent une relecture visuelle : inutile de
    // chercher tant que le relecteur gratuit est saturé.
    if ((name === "commons" || name === "openverse") && ((await getState(env.DB, "review:paused_until")) ?? "") > new Date().toISOString()) {
      trace.push(`${name}: ignoré (relecture visuelle gratuite indisponible)`);
      continue;
    }
    let candidates: ScoredCandidate[] = [];
    try { candidates = await search(); }
    catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      trace.push(`${name} KO ${message.slice(0, 60)}`);
      if (/HTTP_429/.test(message)) throw new Error(`QUOTA_${name.toUpperCase()}`);
      if (isTransientError(message)) throw new Error("SUBREQUEST_LIMIT");
      continue;
    }
    const eligible = candidates
      .filter((candidate) => hasReusableLicense(candidate) && isUsablePhoto(candidate, true))
      .filter((candidate) => candidate.tier !== "B" || candidate.relevance >= 2)
      .map((candidate) => ({ candidate, score: photoScore({ hasPhoto: true, relevance: candidate.relevance, entityMatch: candidate.entityMatch, rightsVerified: true, hd: true }) }))
      .filter(({ score }) => score > audit.score || !audit.rights.verified || audit.broken || audit.duplicate)
      .sort((a, b) => b.score - a.score) // tri stable : l'ordre du fournisseur (moins utilisées d'abord) est conservé
      .slice(0, 4);
    trace.push(`${name}: ${candidates.length} résultats, ${eligible.length} éligibles`);
    for (const { candidate, score } of eligible) {
      try {
        spendFetch(counter, 2); // téléchargement (et redirection éventuelle)
        const original = await downloadImage(candidate.imageUrl);
        // Réutilisation contrôlée avant toute transformation (quota Images).
        const usesBefore = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM article_drafts a JOIN media_assets m ON m.id = a.featured_image_media_id
          WHERE a.status = 'published' AND a.id != ? AND m.original_source_url = ?`).bind(article.id, candidate.imageUrl).first<{ n: number }>())?.n ?? 0;
        if (usesBefore >= (candidate.tier === "B" ? 1 : 3)) throw new Error(`PHOTO_DEJA_UTILISEE_PAR_${usesBefore}_ARTICLE(S)`);
        const optimized = await renderBrandedCrop(env.IMAGES!, original, article.category);
        // Relecture visuelle obligatoire pour TOUTE photo : une métadonnée « représente X »
        // ne prouve pas que X est le sujet de l'article. Relecteur indisponible = pas de photo.
        const reviewPaused = ((await getState(env.DB, "review:paused_until")) ?? "") > new Date().toISOString();
        if (visualChecks < 3 && !reviewPaused) {
          visualChecks++;
          spendFetch(counter, 3); // catalogue des modèles gratuits + 2 essais
          const review = await reviewPhoto(env as any, await renderReviewCrop(env.IMAGES!, original), { title: article.title, excerpt: article.excerpt });
          if (review.unavailable) await setState(env.DB, "review:paused_until", new Date(Date.now() + 20 * 60_000).toISOString());
          if (!review.accepted) throw new Error(review.unavailable ? `REVUE_VISUELLE_INDISPONIBLE:${review.reason}` : review.reason);
          trace.push("revue OK");
        } else throw new Error("REVUE_VISUELLE_INDISPONIBLE");
        // Même fichier source déjà utilisé ailleurs : interdit pour une archive
        // quelconque ; toléré (3 articles au plus) pour la photo de référence
        // d'une personnalité, d'un lieu ou d'une institution.
        const existing = await findDuplicateMedia(env.DB, optimized.sha256, candidate.imageUrl);
        const duplicate = existing && existing.sha256_hash === optimized.sha256 ? existing : null;
        return { candidate, optimized, original, score, duplicate };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (isTransientError(message)) throw new Error("SUBREQUEST_LIMIT");
        trace.push(`rejet ${candidate.provider}: ${message.slice(0, 70)}`);
      }
    }
    if (name === "wikipedia" && eligible.length === 0 && candidates.length === 0) continue;
  }
  return null;
}

async function backupAndWrite(env: RetrofitEnv, article: RetrofitArticle, fields: Record<string, unknown>) {
  const sets = Object.keys(fields).map((key) => `${key} = ?`).join(", ");
  // updated_at, published_at, slug, title et content ne sont jamais modifiés.
  const result = await env.DB.prepare(`UPDATE article_drafts SET ${sets} WHERE id = ? AND status = 'published' AND COALESCE(featured_image_locked, 0) = 0`).bind(...Object.values(fields), article.id).run();
  if ((result.meta.changes ?? 0) < 1) throw new Error("ARTICLE_NON_MIS_A_JOUR");
}

export async function processArticle(env: RetrofitEnv, articleId: number, batchNo: number, counter: Counter) {
  const article = await env.DB.prepare(`SELECT id, slug, title, excerpt, tags, category, substr(content, 1, 1600) AS content, COALESCE(published_at, created_at) AS published_at, ${OLD_FIELDS.join(", ")} FROM article_drafts WHERE id = ? AND status = 'published'`).bind(articleId).first<RetrofitArticle>();
  if (!article) {
    await env.DB.prepare("UPDATE photo_retrofit_items SET state = 'skipped', error = 'ARTICLE_NON_PUBLIE', processed_at = CURRENT_TIMESTAMP WHERE article_id = ?").bind(articleId).run();
    return "skipped";
  }
  counter.n += 25; // lectures/écritures D1 et R2 de l'article (comptées par Cloudflare)
  const oldJson = JSON.stringify(Object.fromEntries(OLD_FIELDS.map((field) => [field, article[field] ?? null])));
  const audit = await auditCurrent(env, article, counter);
  const trace: string[] = [];
  await env.DB.prepare(`UPDATE photo_retrofit_items SET slug = ?, title = ?, category = ?, issues = COALESCE(issues, ?), score_before = COALESCE(score_before, ?), rights_before = COALESCE(rights_before, ?), had_photo_before = COALESCE(had_photo_before, ?),
      old_json = COALESCE(old_json, ?), attempts = attempts + 1, batch_no = ?, audited_at = CURRENT_TIMESTAMP WHERE article_id = ?`)
    .bind(article.slug, article.title, article.category ?? null, audit.issues.join(", "), audit.score, audit.hasPhoto ? (audit.rights.verified ? "verified" : "unverified") : "none", audit.hasPhoto ? 1 : 0, oldJson, batchNo, article.id).run();

  // 1. Photo actuelle conforme : on la garde (alt et crédit complétés au besoin).
  const conform = audit.hasPhoto && !audit.broken && audit.rights.verified && audit.hd && !audit.duplicate && audit.relevance >= 2;
  if (conform) {
    const alt = article.image_alt?.trim() || `Photo illustrant l'article « ${article.title} »`.slice(0, 250);
    await backupAndWrite(env, article, { image_alt: alt, image_strategy: "v4", image_status: "ready", image_search_status: "ready", image_search_completed: 1, image_search_locked: 1 });
    await env.DB.prepare(`UPDATE photo_retrofit_items SET state = 'kept', score_after = ?, rights_after = 'verified', has_photo_after = 1, license_after = ?, provider_after = ?, trace = 'Photo actuelle conforme', error = NULL, processed_at = CURRENT_TIMESTAMP WHERE article_id = ?`)
      .bind(audit.score, audit.rights.license ?? null, audit.media?.original_provider ?? null, article.id).run();
    return "kept";
  }

  // 2. Recherche d'une meilleure photo libre.
  if (!env.IMAGES || !env.MEDIA_BUCKET || !env.MEDIA_PUBLIC_URL) throw new Error("MEDIA_NON_CONFIGURE");
  let found: Awaited<ReturnType<typeof findReplacement>>;
  try { found = await findReplacement(env, article, audit, counter, trace, { contextual: false }); }
  catch (error) {
    await env.DB.prepare("UPDATE photo_retrofit_items SET trace = ? WHERE article_id = ?").bind(trace.join(" | ").slice(0, 900), article.id).run();
    throw error;
  }
  // 3. Rien de plus précis : une photo libre au moins en partie pertinente est conservée.
  if (!found && audit.hasPhoto && !audit.broken && audit.rights.verified && audit.hd && !audit.duplicate && audit.relevance >= 1) {
    await backupAndWrite(env, article, { image_alt: article.image_alt?.trim() || `Photo d'archives illustrant l'article « ${article.title} »`.slice(0, 250), image_strategy: "v4", image_status: "ready", image_search_status: "ready" });
    await env.DB.prepare(`UPDATE photo_retrofit_items SET state = 'kept', score_after = ?, rights_after = 'verified', has_photo_after = 1, license_after = ?, provider_after = ?, trace = ?, error = NULL, processed_at = CURRENT_TIMESTAMP WHERE article_id = ?`)
      .bind(audit.score, audit.rights.license ?? null, audit.media?.original_provider ?? null, `Conservée (pertinence partielle, aucune meilleure photo libre) | ${trace.join(" | ")}`.slice(0, 900), article.id).run();
    return "kept";
  }
  // 4. Plus de photo de contexte (lieu, institution) : trompeuse quand l'événement diffère.
  if (found) {
    const stored = await storeFoundPhoto(env, article.id, article.category, found);
    counter.n += 6;
    const { candidate, score } = found;
    await backupAndWrite(env, article, photoFields(candidate, stored));
    const newJson = JSON.stringify({ image_url: stored.publicUrl, featured_image_media_id: stored.mediaId, image_alt: candidate.alt, image_credit: stored.credit, caption: candidate.caption, source_page: candidate.sourcePageUrl, license: candidate.license, license_url: candidate.licenseUrl, tier: candidate.tier, original_url: stored.originalUrl });
    await env.DB.prepare(`UPDATE photo_retrofit_items SET state = 'replaced', score_after = ?, rights_after = 'verified', has_photo_after = 1, license_after = ?, provider_after = ?, source_page_after = ?, new_json = ?, trace = ?, error = NULL, processed_at = CURRENT_TIMESTAMP WHERE article_id = ?`)
      .bind(score, candidate.license ?? null, candidate.tier === "C" ? "contexte-wikimedia" : candidate.provider, candidate.sourcePageUrl, newJson, trace.join(" | ").slice(0, 900), article.id).run();
    return "replaced";
  }

  // 5. Aucune photo trouvée (réseau, quota) : l'image actuelle reste en place
  // et l'article est retenté plus tard. Plus jamais de visuel « fond bleu ».
  await env.DB.prepare(`UPDATE photo_retrofit_items SET state = 'no_photo', score_after = ?, has_photo_after = ?, trace = ?, error = NULL, processed_at = CURRENT_TIMESTAMP WHERE article_id = ?`)
    .bind(audit.score, audit.hasPhoto ? 1 : 0, `Aucune photo libre trouvée (nouvel essai programmé) | ${trace.join(" | ")}`.slice(0, 900), article.id).run();
  return "no_photo";
}

/** Photos déjà refusées pour cet article depuis sept jours : inutile de payer un nouveau contrôle. */
async function rejectedRecently(db: D1Database, key: string): Promise<Set<string>> {
  const rows = await db.prepare("SELECT image_url FROM photo_candidates WHERE article_key = ? AND accepted = 0 AND checked_at >= datetime('now', '-7 days')").bind(key).all<{ image_url: string }>().catch(() => null);
  return new Set((rows?.results ?? []).map((row) => row.image_url));
}

/** Preuves de sélection : chaque candidat contrôlé, sa note et le motif, pour le tableau de bord. */
async function recordCandidate(db: D1Database, key: string, photo: PhotoCandidate, verdict: Pick<PhotoVerdict, "total" | "breakdown" | "reason" | "accepted">) {
  await db.prepare("CREATE TABLE IF NOT EXISTS photo_candidates (article_key TEXT NOT NULL, source_page TEXT NOT NULL, title TEXT, image_url TEXT, score INTEGER, breakdown_json TEXT, accepted INTEGER NOT NULL, reason TEXT, checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (article_key, source_page))").run();
  await db.prepare("INSERT OR REPLACE INTO photo_candidates (article_key, source_page, title, image_url, score, breakdown_json, accepted, reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(key, photo.sourcePageUrl, photo.title.slice(0, 200), photo.imageUrl, verdict.total, JSON.stringify(verdict.breakdown), verdict.accepted ? 1 : 0, verdict.reason.slice(0, 300)).run();
}

/**
 * Photo libre choisie d'après la lecture de l'article (visual-search.ts) : droits,
 * réutilisation limitée, cadrage HD et contrôle des pixels obligatoire.
 */
export async function findPlannedPhoto(env: RetrofitEnv, article: { id: number | string; title: string; excerpt?: string | null; content?: string | null; category?: string | null; published_at?: string | null }, plan: PhotoPlan, trace: string[]): Promise<{ found: Found | null; technical: boolean }> {
  // 24 requêtes au plus par passe : 16 de recherche, le reste pour télécharger ; la suite du traitement garde sa part du quota.
  const exclude = await rejectedRecently(env.DB, `draft:${article.id}`);
  let technical = false; let best: { photo: FoundPhoto; original: DownloadedImage; verdict: PhotoVerdict } | null = null;
  const year = Number(String(article.published_at ?? "").slice(0, 4)) || new Date().getUTCFullYear();
  const log = async (photo: PhotoCandidate, verdict: Pick<PhotoVerdict, "total" | "breakdown" | "reason" | "accepted">) => { await recordCandidate(env.DB, `draft:${article.id}`, photo, verdict).catch(() => {}); };
  /** Une passe de recherche et de contrôle. `usable` faux : contrôleur visuel indisponible, inutile de continuer. */
  const pass = async (step: PhotoPlan): Promise<{ usable: boolean; context: boolean }> => {
  const counter: Counter = { n: 0, ext: EXTERNAL_FETCH_BUDGET - 24 }; let checks = 0; let tried = 0; let usable = true;
  const search = await searchPhotos({ publishedAt: article.published_at }, step, (url) => {
    if (counter.ext >= EXTERNAL_FETCH_BUDGET - 8) throw new Error("SEARCH_BUDGET");
    return getJson<unknown>(url, counter);
  }, { exclude });
  trace.push(...search.trace.map((line) => line.slice(0, 110)));
  technical ||= search.technical;
  for (const { candidate: photo, score, level, subject } of search.photos) {
    if (checks >= 5 || tried >= 8 || (best && best.verdict.total >= EXCELLENT_SCORE)) break;
    tried++;
    try {
      const uses = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM article_drafts a JOIN media_assets m ON m.id = a.featured_image_media_id
        WHERE a.status = 'published' AND a.id != ? AND m.original_source_url = ?`).bind(Number(article.id), photo.imageUrl).first<{ n: number }>())?.n ?? 0;
      if (uses >= (level === "context" ? 1 : 3)) throw new Error(`PHOTO_DEJA_UTILISEE_${uses}`);
      spendFetch(counter, 2);
      const original = await downloadImage(photo.imageUrl);
      checks++;
      const verdict = await judgePhoto(env as any, await renderReviewCrop(env.IMAGES!, original), article, { title: photo.title, description: photo.description, categories: photo.categories, date: photo.takenAt, use: level === "context" ? "context" : "archive", scene: level === "context" ? photo.query : null },
        { ageYears: score.photoYear === null ? null : Math.max(0, year - score.photoYear), sameEvent: level === "event", reused: uses, documented: Boolean(photo.creator && (photo.takenAt || photo.description)) });
      if (verdict.unreadable) { technical = true; trace.push(`réponse illisible, photo suivante : ${photo.title.slice(0, 40)}`); continue; }
      if (verdict.unavailable) { technical = true; usable = false; trace.push(`contrôle visuel indisponible : ${verdict.reason}`); break; }
      await log(photo, verdict);
      if (!verdict.accepted) throw new Error(`${verdict.total}/100 ${verdict.reason}`);
      if (!best || verdict.total > best.verdict.total) best = { photo: { candidate: photo, score, level, subject }, original, verdict };
    } catch (error) {
      if (isDownloadOutage(String((error as Error)?.message ?? error))) technical = true;
      trace.push(`rejet ${photo.title.slice(0, 40)} : ${String((error as Error)?.message ?? error).slice(0, 60)}`);
    }
  }
  return { usable, context: search.photos.some((item) => item.level === "context") };
  };
  const scenes = [...plan.scenes.slice(0, 1), ...serviceScenes(article), ...plan.scenes.slice(1, 3)];
  const first = await pass({ ...plan, scenes });
  // Photos du sujet nommé toutes refusées (souvent de simples vues du lieu) : on cherche alors les scènes de l'histoire.
  if (!best && first.usable && !first.context && scenes.length) { trace.push("sujet sans photo valable : recherche des scènes"); await pass({ subjects: [], scenes }); }
  if (best) {
    const { photo: { candidate: photo, score, level, subject }, original, verdict } = best as { photo: FoundPhoto; original: DownloadedImage; verdict: PhotoVerdict };
    try {
      const optimized = await renderBrandedCrop(env.IMAGES!, original, article.category);
      score.total = verdict.total; score.breakdown = verdict.breakdown; score.reasons = [verdict.reason];
      const existing = await findDuplicateMedia(env.DB, optimized.sha256, photo.imageUrl);
      const candidate: ScoredCandidate = {
        ...photo, relevance: 3, entityMatch: level !== "context", tier: level === "context" ? "C" : "A", label: subject,
        caption: `${score.label ?? "Photo"} · ${subject}`.slice(0, 200), alt: `${score.label ? `${score.label} : ` : ""}${(photo.description || photo.title).replace(/\s+/g, " ").slice(0, 160)}`.slice(0, 250),
        v5: { score, takenAt: photo.takenAt, entities: [subject], query: photo.query, description: photo.description },
      };
      trace.push(`photo retenue (${level}, ${verdict.total}/100) : ${photo.title.slice(0, 60)}`);
      return { found: { candidate, optimized, original, score: score.total, duplicate: existing?.sha256_hash === optimized.sha256 ? existing : null }, technical };
    } catch (error) { technical = true; trace.push(`rendu impossible : ${String((error as Error)?.message ?? error).slice(0, 50)}`); }
  }
  return { found: null, technical };
}

type Found = NonNullable<Awaited<ReturnType<typeof findReplacement>>>;

/** Champs photo d'un article (jamais le texte, l'URL ni les dates). */
export function photoFields(candidate: ScoredCandidate, stored: { publicUrl: string; mediaId: string; credit: string }) {
  return {
    image_url: stored.publicUrl, featured_image_url: stored.publicUrl, featured_image_media_id: stored.mediaId, image_alt: candidate.alt, image_credit: stored.credit,
    image_source: candidate.provider === "openverse" ? "Openverse" : "Wikimedia Commons", image_kind: candidate.tier === "C" ? "wikimedia" : "specific", image_source_url: candidate.imageUrl,
    image_source_page: candidate.sourcePageUrl, image_strategy: "v4", image_status: "ready", image_search_status: "ready", image_search_provider: candidate.provider,
    image_search_completed: 1, image_search_locked: 1, image_query: candidate.title.slice(0, 200),
  };
}

/**
 * Range la photo : original brut (conservé séparément) et version recadrée et
 * signée (servie) dans R2, fiche médiathèque, signature enregistrée.
 */
export async function storeFoundPhoto(env: RetrofitEnv, articleId: number | string, category: string | null | undefined, found: Found, options: { registerBranding?: boolean } = {}) {
  if (!env.MEDIA_BUCKET || !env.MEDIA_PUBLIC_URL) throw new Error("MEDIA_NON_CONFIGURE");
  const storage = createMediaStorage(env.MEDIA_BUCKET, env.MEDIA_PUBLIC_URL);
  if (!storage) throw new Error("MEDIA_NON_CONFIGURE");
  const { candidate, optimized, original, score, duplicate } = found;
  const nature = candidate.v5 ? (candidate.v5.score.label ?? "Photo") : candidate.tier === "C" ? "Photo d'illustration (lieu en lien avec le sujet)" : "Photo d'archives";
  const credit = `${nature} · ${candidate.credit} · Recadrage et signature Bobo News · ${candidate.licenseUrl || "Domaine public"} · ${candidate.sourcePageUrl}`;
  const originalKey = `articles/${articleId}/original-${original.sha256.slice(0, 16)}.${original.extension || "jpg"}`;
  await env.MEDIA_BUCKET.put(originalKey, original.bytes, { httpMetadata: { contentType: original.mimeType, cacheControl: "public, max-age=31536000, immutable" }, customMetadata: { sourceUrl: candidate.imageUrl, license: candidate.license ?? "" } });
  const originalUrl = `${env.MEDIA_PUBLIC_URL.replace(/\/$/, "")}/${originalKey}`;
  let mediaId: string; let publicUrl: string;
  if (duplicate) {
    await env.DB.prepare("UPDATE media_assets SET rights_status = 'authorized', validation_status = 'validated', status = 'active', copyright_notice = ?, credit = ?, caption = ?, original_provider = ? WHERE id = ?")
      .bind(candidate.copyrightNotice ?? null, credit, candidate.caption, candidate.provider, duplicate.id).run();
    if (!duplicate.public_url_article) throw new Error("MEDIA_EXISTANT_SANS_URL");
    mediaId = duplicate.id; publicUrl = duplicate.public_url_article;
  } else {
    try {
      const media = await createMediaAsset(env.DB, storage, optimized, { ...candidate, credit }, candidate.title, category ?? "", candidate.alt, `retrofit-${articleId}`, "licensed");
      await env.DB.prepare("UPDATE media_assets SET caption = ?, relevance_score = ?, quality_score = 100, storage_key_original = ? WHERE id = ?").bind(candidate.caption, score, originalKey, media.id).run();
      mediaId = media.id; publicUrl = media.publicUrl;
    } catch (error) {
      // Même visuel créé au même instant par une autre file : on le réutilise.
      if (!/UNIQUE/i.test(String(error))) throw error;
      const same = await env.DB.prepare("SELECT id, public_url_article FROM media_assets WHERE sha256_hash = ?").bind(optimized.sha256).first<{ id: string; public_url_article: string }>();
      if (!same) throw error;
      mediaId = same.id; publicUrl = same.public_url_article;
    }
  }
  await env.DB.prepare("INSERT INTO article_media (id, article_id, media_id, role, assigned_by, assignment_reason) VALUES (?, ?, ?, 'featured', 'automatic', 'photo-engine') ON CONFLICT(article_id, role) DO UPDATE SET media_id = excluded.media_id, assignment_reason = excluded.assignment_reason")
    .bind(`article_media_${crypto.randomUUID().replace(/-/g, "")}`, `draft:${articleId}`, mediaId).run();
  if (candidate.v5) await recordProvenance(env.DB, { mediaId, articleKey: `draft:${articleId}`, candidate, originalUrl }).catch((error) => console.warn(JSON.stringify({ event: "photo_provenance_failed", articleId, error: String(error).slice(0, 160) })));
  if (options.registerBranding !== false) await registerBrandedPhoto(env.DB, { articleId: Number(articleId), mediaId, category: category ?? null, originalUrl, url: publicUrl, key: storageKeyFromUrl(env.MEDIA_PUBLIC_URL, publicUrl) });
  return { mediaId, publicUrl, credit, originalUrl };
}

let provenanceReady: Promise<unknown> | undefined;
/** Fiche de provenance (migration 0017, créée au besoin) : auteur, licence, dates, entités, note, recadrage. */
async function recordProvenance(db: D1Database, input: { mediaId: string; articleKey: string; candidate: ScoredCandidate; originalUrl: string }) {
  provenanceReady ??= db.prepare(`CREATE TABLE IF NOT EXISTS photo_provenance (media_id TEXT NOT NULL, article_key TEXT NOT NULL, engine_version TEXT NOT NULL, original_url TEXT NOT NULL, source_page_url TEXT NOT NULL, author TEXT, license TEXT NOT NULL, license_url TEXT, rights_status TEXT NOT NULL, taken_at TEXT, retrieved_at TEXT NOT NULL, entities_json TEXT, score INTEGER NOT NULL, score_json TEXT NOT NULL, selection_reason TEXT, archive_label TEXT, query TEXT, transformations TEXT NOT NULL, PRIMARY KEY (media_id, article_key))`).run().catch((error) => { provenanceReady = undefined; throw error; });
  await provenanceReady;
  const { candidate } = input; const v5 = candidate.v5!;
  await db.prepare(`INSERT INTO photo_provenance (media_id, article_key, engine_version, original_url, source_page_url, author, license, license_url, rights_status, taken_at, retrieved_at, entities_json, score, score_json, selection_reason, archive_label, query, transformations)
    VALUES (?, ?, 'v5', ?, ?, ?, ?, ?, 'verified', ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(media_id, article_key) DO UPDATE SET score = excluded.score, score_json = excluded.score_json, selection_reason = excluded.selection_reason, retrieved_at = excluded.retrieved_at`)
    .bind(input.mediaId, input.articleKey, candidate.imageUrl, candidate.sourcePageUrl, candidate.creator ?? null, candidate.license ?? "", candidate.licenseUrl ?? null,
      v5.takenAt ?? null, new Date().toISOString(), JSON.stringify(v5.entities), v5.score.total, JSON.stringify(v5.score.breakdown), v5.score.reasons.join(" ; ").slice(0, 400),
      v5.score.label, v5.query ?? null, "Recadrage 16:9 (gravité visage/auto), logo Bobo News en bas à gauche, rubrique en bas à droite, WebP ; original conservé dans R2").run();
}

/* ------------------------------------------------------------------ */
/* Lots                                                                */
/* ------------------------------------------------------------------ */

export async function runRetrofitBatch(env: RetrofitEnv, options: { limit?: number; chain?: boolean; source?: string } = {}) {
  await ensureRetrofitSchema(env.DB);
  const owner = crypto.randomUUID().slice(0, 8);
  let shard = -1;
  for (let candidate = 0; candidate < RETROFIT_SHARDS; candidate++) if (await acquireLease(env.DB, owner, leaseKey(candidate))) { shard = candidate; break; }
  if (shard < 0) return { ok: true, skipped: "LOTS_DEJA_EN_COURS" };
  const started = Date.now();
  const counter: Counter = { n: 0, ext: 0 };
  const outcome: Record<string, number> = { kept: 0, replaced: 0, no_photo: 0, skipped: 0, error: 0 };
  let stopReason = "";
  let batchNo = 0;
  try {
    const enrolled = await enrollPublished(env.DB);
    await incrementState(env.DB, "batches");
    batchNo = Number(await getState(env.DB, "batches") ?? 1);
    if (!(await getState(env.DB, "started_at"))) await setState(env.DB, "started_at", new Date().toISOString());
    const limit = Math.max(1, Math.min(options.limit ?? RETROFIT_BATCH_SIZE, RETROFIT_BATCH_SIZE));
    // Catalogue entièrement traité : nouvelle chance, tous les 3 jours, pour
    // les articles restés sans photo libre (nouvelles photos sur Commons,
    // relecteur visuel à nouveau disponible).
    const pendingNow = (await env.DB.prepare("SELECT COUNT(*) AS n FROM photo_retrofit_items WHERE state = 'pending'").first<{ n: number }>())?.n ?? 0;
    if (!pendingNow) {
      await env.DB.prepare(`UPDATE photo_retrofit_items SET state = 'pending', attempts = 0 WHERE article_id IN (
        SELECT article_id FROM photo_retrofit_items WHERE state = 'no_photo' AND processed_at <= datetime('now', '-2 hours') ORDER BY processed_at LIMIT ?)`).bind(limit).run();
    }
    const rows = (await env.DB.prepare(`SELECT article_id FROM photo_retrofit_items WHERE (state = 'pending' OR (state = 'error' AND attempts < ?)) AND article_id % ? = ? ORDER BY attempts ASC, article_id ASC LIMIT ?`).bind(MAX_ATTEMPTS, RETROFIT_SHARDS, shard, limit).all<{ article_id: number }>()).results ?? [];
    for (const row of rows) {
      if (Date.now() - started > RETROFIT_TIME_BUDGET_MS) { stopReason = "BUDGET_TEMPS"; break; }
      if (counter.n > RETROFIT_SUBREQUEST_BUDGET - 40 || counter.ext > EXTERNAL_FETCH_STOP) { stopReason = "BUDGET_SOUS_REQUETES"; break; }
      try {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const state = await Promise.race([
          processArticle(env, row.article_id, batchNo, counter),
          new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("ARTICLE_TIMEOUT_60S")), 60_000); }),
        ]).finally(() => { if (timer) clearTimeout(timer); });
        outcome[state] = (outcome[state] ?? 0) + 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        outcome.error++;
        // Quota d'un fournisseur ou budget de l'exécution : l'article n'est pas
        // pénalisé, il sera repris au lot suivant.
        const transient = isTransientError(message);
        await env.DB.prepare(`UPDATE photo_retrofit_items SET state = CASE WHEN ? THEN 'pending' ELSE 'error' END, attempts = CASE WHEN ? THEN MAX(attempts - 1, 0) ELSE attempts END, error = ?, processed_at = CURRENT_TIMESTAMP WHERE article_id = ?`)
          .bind(transient ? 1 : 0, transient ? 1 : 0, message.slice(0, 300), row.article_id).run();
        await incrementState(env.DB, "errors");
        if (transient) { stopReason = message; break; }
      }
    }
    const remaining = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM photo_retrofit_items WHERE state = 'pending' OR (state = 'error' AND attempts < ?)`).bind(MAX_ATTEMPTS).first<{ n: number }>())?.n ?? 0;
    if (!remaining && !(await getState(env.DB, "completed_at"))) await setState(env.DB, "completed_at", new Date().toISOString());
    await setState(env.DB, "live_metrics", JSON.stringify(await computeLiveMetrics(env)));
    await setState(env.DB, `last_batch_at:${shard}`, new Date().toISOString());
    await setState(env.DB, "last_batch", JSON.stringify({ at: new Date().toISOString(), batchNo, shard, source: options.source ?? "manual", enrolled, processed: rows.length, outcome, processedNow: Object.values(outcome).reduce((a, b) => a + b, 0), stopReason, subrequests: counter.n, externalFetches: counter.ext, durationMs: Date.now() - started, remaining }));
    // Enchaînement autonome : le lot suivant est programmé tant qu'il reste des articles.
    const shardRemaining = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM photo_retrofit_items WHERE (state = 'pending' OR (state = 'error' AND attempts < ?)) AND article_id % ? = ?`).bind(MAX_ATTEMPTS, RETROFIT_SHARDS, shard).first<{ n: number }>())?.n ?? 0;
    if (options.chain && remaining > 0 && shardRemaining > 0 && env.NEWS_QUEUE) {
      const delaySeconds = /QUOTA/.test(stopReason) ? 900 : 2;
      await env.NEWS_QUEUE.send({ type: "photo_retrofit", created_at: new Date().toISOString() }, { delaySeconds });
    }
    return { ok: true, batchNo, enrolled, processed: rows.length, outcome, stopReason, subrequests: counter.n, durationMs: Date.now() - started, remaining };
  } finally {
    await releaseLease(env.DB, owner, leaseKey(shard));
  }
}

/**
 * Chien de garde appelé par toutes les tâches planifiées : si l'enchaînement
 * s'est arrêté (exécution interrompue par la plateforme), il le relance.
 */
export async function retrofitWatchdog(env: RetrofitEnv) {
  await ensureRetrofitSchema(env.DB);
  const pending = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM photo_retrofit_items WHERE state = 'pending' OR (state = 'error' AND attempts < ?)`).bind(MAX_ATTEMPTS).first<{ n: number }>())?.n ?? 0;
  if (!pending || !env.NEWS_QUEUE) return { kicked: false, pending };
  let kicked = 0;
  const now = new Date().toISOString();
  for (let shard = 0; shard < RETROFIT_SHARDS; shard++) {
    const lease = (await getState(env.DB, leaseKey(shard))) ?? "";
    if (lease.slice(0, 24) > now) continue;
    const last = (await getState(env.DB, `last_batch_at:${shard}`)) ?? "";
    if (last && Date.parse(last) > Date.now() - 4 * 60_000) continue;
    await env.NEWS_QUEUE.send({ type: "photo_retrofit", chain: true, created_at: now });
    kicked++;
  }
  return { kicked: kicked > 0, shards: kicked, pending };
}

/** Retour arrière d'un article (ou de tous) vers sa photo d'origine. */
export async function rollbackRetrofit(env: RetrofitEnv, articleId?: number) {
  await ensureRetrofitSchema(env.DB);
  const rows = (await env.DB.prepare(`SELECT article_id, old_json FROM photo_retrofit_items WHERE state IN ('replaced', 'no_photo', 'kept') AND old_json IS NOT NULL AND rolled_back_at IS NULL ${articleId ? "AND article_id = ?" : ""} LIMIT 500`).bind(...(articleId ? [articleId] : [])).all<{ article_id: number; old_json: string }>()).results ?? [];
  let restored = 0;
  for (const row of rows) {
    const old = JSON.parse(row.old_json) as Record<string, unknown>;
    const fields = OLD_FIELDS.filter((field) => field in old);
    await env.DB.prepare(`UPDATE article_drafts SET ${fields.map((field) => `${field} = ?`).join(", ")} WHERE id = ?`).bind(...fields.map((field) => old[field] ?? null), row.article_id).run();
    await env.DB.prepare("UPDATE photo_retrofit_items SET state = 'rolled_back', rolled_back_at = CURRENT_TIMESTAMP WHERE article_id = ?").bind(row.article_id).run();
    restored++;
  }
  return { ok: true, restored };
}

/* ------------------------------------------------------------------ */
/* Tableau de bord                                                     */
/* ------------------------------------------------------------------ */

/** Mesure en direct du catalogue publié (lecture complète : mise en cache après chaque lot). */
export async function computeLiveMetrics(env: RetrofitEnv) {
  const rows = (await env.DB.prepare(`SELECT a.id, a.image_url, a.image_source_page, m.id AS media_id, m.original_provider, m.copyright_notice, m.credit, m.width, m.height, m.sha256_hash
    FROM article_drafts a LEFT JOIN media_assets m ON m.id = a.featured_image_media_id WHERE a.status = 'published'`).all<MediaRow & { id: number; image_url: string | null; image_source_page: string | null; media_id: string | null }>()).results ?? [];
  const published = rows.length;
  let photos = 0, photosVerified = 0, rightsVerified = 0, withoutImage = 0, editorial = 0;
  const hashes = new Map<string, number>();
  for (const row of rows) {
    if (!row.image_url) { withoutImage++; continue; }
    const rights = verifiedRights(row.media_id ? row : null, row.image_source_page);
    if (rights.verified) rightsVerified++;
    if (row.original_provider === EDITORIAL_VISUAL_PROVIDER) { editorial++; continue; }
    if (!row.media_id) continue;
    photos++;
    if (rights.verified) photosVerified++;
    if (row.sha256_hash) hashes.set(row.sha256_hash, (hashes.get(row.sha256_hash) ?? 0) + 1);
  }
  const duplicates = [...hashes.values()].filter((n) => n > 1).reduce((sum, n) => sum + n - 1, 0);
  const pct = (n: number) => (published ? Math.round((n / published) * 1000) / 10 : 0);
  return {
    at: new Date().toISOString(), published, photos, photosVerified, editorial, withoutImage, duplicates,
    photosWithUnverifiedRights: photos - photosVerified,
    livePhotoCoveragePercent: pct(photos), liveVerifiedPhotoCoveragePercent: pct(photosVerified), liveRightsVerifiedPercent: pct(rightsVerified),
    verifiedRightsAmongPhotosPercent: photos ? Math.round((photosVerified / photos) * 1000) / 10 : 100,
  };
}

export async function retrofitStatus(env: RetrofitEnv, options: { flaggedLimit?: number; refresh?: boolean } = {}) {
  await ensureRetrofitSchema(env.DB);
  const [states, scores, licenses, flagged, recent, state, errors] = await Promise.all([
    env.DB.prepare("SELECT state, COUNT(*) AS n FROM photo_retrofit_items GROUP BY state").all<{ state: string; n: number }>(),
    env.DB.prepare(`SELECT ROUND(AVG(CASE WHEN state IN ('kept','replaced','no_photo') THEN score_after END), 1) AS after_processed,
      ROUND(AVG(CASE WHEN state IN ('kept','replaced','no_photo') THEN score_before END), 1) AS before_processed,
      ROUND(AVG(CASE WHEN state = 'replaced' THEN score_before END), 1) AS before_replaced, ROUND(AVG(CASE WHEN state = 'replaced' THEN score_after END), 1) AS after_replaced,
      SUM(CASE WHEN had_photo_before = 1 THEN 1 ELSE 0 END) AS had_photo_before, SUM(CASE WHEN rights_before = 'verified' AND had_photo_before = 1 THEN 1 ELSE 0 END) AS verified_before,
      SUM(CASE WHEN state IN ('kept','replaced') AND rights_after = 'verified' THEN 1 ELSE 0 END) AS licenses_verified,
      COUNT(CASE WHEN audited_at IS NOT NULL THEN 1 END) AS audited FROM photo_retrofit_items`).first<Record<string, number>>(),
    env.DB.prepare("SELECT COALESCE(license_after, '?') AS license, provider_after AS provider, COUNT(*) AS n FROM photo_retrofit_items WHERE state IN ('kept','replaced','no_photo') GROUP BY 1, 2 ORDER BY n DESC LIMIT 30").all(),
    env.DB.prepare("SELECT article_id, slug, title, category, issues, trace FROM photo_retrofit_items WHERE state = 'no_photo' ORDER BY article_id DESC LIMIT ?").bind(options.flaggedLimit ?? 100).all(),
    env.DB.prepare("SELECT article_id, slug, title, state, score_before, score_after, provider_after, license_after, processed_at, error FROM photo_retrofit_items WHERE processed_at IS NOT NULL ORDER BY processed_at DESC LIMIT 12").all(),
    env.DB.prepare("SELECT key, value, updated_at FROM photo_retrofit_state WHERE key NOT LIKE 'openverse:%'").all<{ key: string; value: string; updated_at: string }>(),
    env.DB.prepare("SELECT article_id, title, error FROM photo_retrofit_items WHERE state = 'error' ORDER BY processed_at DESC LIMIT 20").all(),
  ]);
  const byState = Object.fromEntries((states.results ?? []).map((row) => [row.state, row.n]));
  const kv = Object.fromEntries((state.results ?? []).map((row) => [row.key, row.value]));
  let live = kv.live_metrics ? JSON.parse(kv.live_metrics) : null;
  if (options.refresh || !live) { live = await computeLiveMetrics(env); await setState(env.DB, "live_metrics", JSON.stringify(live)); }
  const enrolled = Object.values(byState).reduce((sum, n) => sum + n, 0);
  const published = live.published ?? enrolled;
  const done = (byState.kept ?? 0) + (byState.replaced ?? 0) + (byState.no_photo ?? 0) + (byState.skipped ?? 0);
  const audited = scores?.audited ?? 0;
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);
  const branding = await brandingStatus(env.DB).catch(() => null);
  return {
    ok: true,
    branding,
    totals: {
      published, enrolled, audited, processed: done,
      kept: byState.kept ?? 0, replaced: byState.replaced ?? 0, noPhoto: byState.no_photo ?? 0,
      errors: byState.error ?? 0, rolledBack: byState.rolled_back ?? 0,
      remaining: (byState.pending ?? 0) + (byState.error ?? 0),
      progressPercent: pct(done, enrolled),
    },
    coverage: {
      photoCoverageBeforePercent: pct(scores?.had_photo_before ?? 0, audited),
      verifiedPhotoCoverageBeforePercent: pct(scores?.verified_before ?? 0, audited),
      ...live,
    },
    scores: { averageBefore: scores?.before_processed ?? null, averageAfter: scores?.after_processed ?? null, replacedBefore: scores?.before_replaced ?? null, replacedAfter: scores?.after_replaced ?? null },
    licensesVerified: scores?.licenses_verified ?? 0,
    licenses: licenses.results ?? [],
    errorsTotal: Number(kv.errors ?? 0),
    recentErrors: errors.results ?? [],
    cost: { euros: 0, paidProvidersCalled: 0, note: "Wikipédia, Wikimedia Commons et Openverse sont gratuits ; relecture visuelle limitée à l'allocation gratuite Workers AI ou aux modèles OpenRouter à 0 $. Google, Serper, Apify et Bright Data ne sont jamais appelés par la refonte." },
    run: { startedAt: kv.started_at ?? null, completedAt: kv.completed_at ?? null, batches: Number(kv.batches ?? 0), lastBatch: kv.last_batch ? JSON.parse(kv.last_batch) : null, leaseActive: Boolean(kv.lease && kv.lease.slice(0, 24) > new Date().toISOString()) },
    flagged: flagged.results ?? [],
    recent: recent.results ?? [],
  };
}
