import { planFromBrief, type PhotoPlan } from "../visual-search";
import type { D1Database } from "@cloudflare/workers-types";
import { hashBytes } from "../remote-image";
import { buildBrief, buildImagePrompt, inventsPublicScene, withoutPublicScene, type ArticleInput, type Brief, type SourceExcerpt } from "./brief";
import { AI_MENTION, GEMINI_ILLUSTRATION_KIND, GEMINI_ILLUSTRATION_PROVIDER, MAX_ATTEMPTS, MIN_SCORE, geminiIllustrationsEnabled, type IllustrationEnv } from "./config";
import { aiShareReached } from "./ai-share";
import { CLOUDFLARE_IMAGE_MODEL, buildShortPrompt, cloudflareImage, cloudflareImagesEnabled } from "./cloudflare-image";
import { EngineUnavailableError, geminiImage } from "./gemini-client";
import { SECOND_REVIEW_MODEL, scoreImage, secondOpinion, secondReviewAvailable } from "./quality";
import { formatDefect, reviewCopy, storeVariants } from "./render";
import { ensureIllustrationSchema, isHeldForFactCheck } from "./store";

export type ArticleTable = "articles" | "article_drafts";
export type IllustrationResult =
  | { status: "accepted"; mediaId: string; publicUrl: string; score: number }
  /** Fait central non confirmé : pas d'image, article isolé pour vérification. */
  | { status: "fact-check"; reason: string }
  /** Trois propositions refusées : repli autorisé. */
  | { status: "exhausted"; reason: string }
  /** Budget, quota ou panne : nouvel essai plus tard. */
  | { status: "unavailable"; reason: string }
  | { status: "disabled"; reason: string };

export const articleKey = (table: ArticleTable, id: string | number) => table === "articles" ? String(id) : `draft:${id}`;
const plain = (html: unknown) => String(html ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/** Article complet lu en base : l'appelant n'en transmet parfois que le titre. */
export async function loadArticle(db: D1Database, table: ArticleTable, id: string | number): Promise<{ article: ArticleInput; sources: SourceExcerpt[]; row: Record<string, unknown> } | null> {
  const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first<Record<string, unknown>>();
  if (!row) return null;
  const article: ArticleInput = {
    title: plain(row.title), summary: plain(row.excerpt ?? row.chapo), content: plain(row.content), category: row.category ? String(row.category) : null,
    publishedAt: row.published_at ? String(row.published_at) : null,
  };
  let sources: SourceExcerpt[] = [];
  if (table === "article_drafts" && row.cluster_id) {
    const rows = await db.prepare(`SELECT r.title, r.description, r.url, s.name FROM cluster_items ci JOIN raw_items r ON r.id = ci.raw_item_id LEFT JOIN sources s ON s.id = r.source_id
      WHERE ci.cluster_id = ? ORDER BY r.published_at DESC LIMIT 6`).bind(row.cluster_id).all<{ title: string; description: string | null; url: string; name: string | null }>();
    sources = (rows.results ?? []).map((item) => ({ publisher: item.name || hostOf(item.url), title: plain(item.title), text: plain(item.description).slice(0, 1500) }));
  }
  return { article, sources, row };
}
const hostOf = (url: string) => { try { return new URL(url).hostname; } catch { return "source"; } };

/** À augmenter quand la direction artistique change : les articles restés sans image retrouvent trois essais. */
const DIRECTION_VERSION = "photo-4";

export async function inputHash(article: ArticleInput) {
  const text = JSON.stringify([DIRECTION_VERSION, article.title, article.summary, article.content, article.category]);
  return (await hashBytes(new TextEncoder().encode(text).buffer as ArrayBuffer)).slice(0, 32);
}

/** L'illustration a-t-elle été validée pour le texte actuel ? */
export async function illustrationMatchesText(db: D1Database, table: ArticleTable, id: string | number, generationId: unknown) {
  await ensureIllustrationSchema(db);
  const [loaded, generation] = [await loadArticle(db, table, id), await db.prepare("SELECT input_hash FROM image_generations WHERE id = ?").bind(generationId ?? "").first<{ input_hash: string }>()];
  return Boolean(loaded && generation && generation.input_hash === await inputHash(loaded.article));
}

type StoredBrief = { brief: Brief; approved: boolean };
async function readBrief(db: D1Database, key: string, hash: string): Promise<StoredBrief | null> {
  const row = await db.prepare("SELECT brief_json, approved_at FROM image_briefs WHERE article_key = ? AND input_hash = ?").bind(key, hash).first<{ brief_json: string; approved_at: string | null }>();
  return row ? { brief: JSON.parse(row.brief_json) as Brief, approved: Boolean(row.approved_at) } : null;
}

/**
 * Contrôle exigé avant toute publication automatique. Aucune vérification possible = pas de
 * publication (« PENDING », reprise au passage suivant). Générateur coupé : contrôle inactif.
 */
export async function publicationFactHold(env: IllustrationEnv, id: number): Promise<"FACT_CHECK_REQUIRED" | "FACT_CHECK_PENDING" | null> {
  const key = articleKey("article_drafts", id);
  // Un texte corrigé est vérifié de nouveau ; à défaut, le dernier verdict connu s'applique.
  const facts = await factStatusOf(env, "article_drafts", id);
  if (!facts) return await isHeldForFactCheck(env.DB, key) ? "FACT_CHECK_REQUIRED" : geminiIllustrationsEnabled(env) ? "FACT_CHECK_PENDING" : null;
  // Sans aucune source, rien n'est vérifiable : la machine ne publie pas, une personne peut le décider.
  return ["unverified", "unsourced"].includes(facts.status) && !facts.approved ? "FACT_CHECK_REQUIRED" : null;
}

/** Vérification des faits et brief visuel, réutilisés tant que le texte ne change pas. */
async function ensureBrief(env: IllustrationEnv, key: string, hash: string, article: ArticleInput, sources: SourceExcerpt[], call: { backfill: boolean }): Promise<StoredBrief | null> {
  const known = await readBrief(env.DB, key, hash);
  if (known) return known;
  const { brief, model } = await buildBrief(env, article, sources, call);
  if (!brief) {
    // Trois réponses illisibles pour ce texte : une personne tranche, on ne paie pas sans fin.
    const failure = await env.DB.prepare(`INSERT INTO image_engine_state (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1, updated_at = CURRENT_TIMESTAMP RETURNING value`).bind(`brief:${key}:${hash}`).first<{ value: string }>();
    if (Number(failure?.value) < 3) return null;
    const manual: Brief = {
      factStatus: "unverified", verifiedFacts: [], unverifiedClaims: ["Vérification automatique impossible : réponses illisibles."], people: [], places: [], organizations: [], events: [], themes: [],
      visualSubject: `A sober symbolic composition about this story: ${article.title}`.slice(0, 500), mustShow: [], mustAvoid: [], sensitive: true, treatment: "conceptual",
    };
    await env.DB.prepare("INSERT OR REPLACE INTO image_briefs (article_key, input_hash, brief_json, fact_status, model) VALUES (?, ?, ?, 'unverified', 'manual')").bind(key, hash, JSON.stringify(manual)).run();
    return { brief: manual, approved: false };
  }
  await env.DB.prepare("INSERT OR REPLACE INTO image_briefs (article_key, input_hash, brief_json, fact_status, model) VALUES (?, ?, ?, ?, ?)").bind(key, hash, JSON.stringify(brief), brief.factStatus, model).run();
  return { brief, approved: false };
}

/** Vérification des faits seule (audit du catalogue). `null` : moteur indisponible. */
export async function factStatusOf(env: IllustrationEnv, table: ArticleTable, id: string | number, backfill = false): Promise<{ status: string; approved: boolean } | null> {
  if (!geminiIllustrationsEnabled(env)) return null;
  await ensureIllustrationSchema(env.DB);
  const loaded = await loadArticle(env.DB, table, id);
  if (!loaded) return null;
  try {
    const stored = await ensureBrief(env, articleKey(table, id), await inputHash(loaded.article), loaded.article, loaded.sources, { backfill });
    return stored ? { status: stored.brief.factStatus, approved: stored.approved } : null;
  } catch (error) {
    if (error instanceof EngineUnavailableError) return null;
    throw error;
  }
}

/** Que chercher comme vraie photo, d'après la lecture de l'article. `null` : lecture impossible ou faits à vérifier. */
export async function photoPlanOf(env: IllustrationEnv, table: ArticleTable, id: string | number, backfill: boolean): Promise<PhotoPlan | null> {
  if (!geminiIllustrationsEnabled(env)) return null;
  await ensureIllustrationSchema(env.DB);
  const loaded = await loadArticle(env.DB, table, id);
  if (!loaded) return null;
  try {
    const stored = await ensureBrief(env, articleKey(table, id), await inputHash(loaded.article), loaded.article, loaded.sources, { backfill });
    if (!stored || (stored.brief.factStatus === "unverified" && !stored.approved)) return null;
    return planFromBrief(loaded.article.title, stored.brief);
  } catch (error) { if (error instanceof EngineUnavailableError) return null; throw error; }
}

type GenerationRow = { id: string; attempt: number; status: string; prompt: string; model: string | null; raw_key: string | null; reject_reason: string | null; qa_json: string | null };

export type IllustrateOptions = { backfill?: boolean; now?: () => number; renewLock?: () => Promise<unknown> };

/** Au-delà, la file reprend l'article plus tard : une exécution reste bornée. */
const TIME_BUDGET_MS = 5 * 60_000;

/**
 * Un article → une illustration validée, rangée et assignée.
 * L'appelant détient le verrou de l'article (image_processing_locks).
 */
export async function illustrateArticle(env: IllustrationEnv, table: ArticleTable, id: string | number, trace: string[], options: IllustrateOptions = {}): Promise<IllustrationResult> {
  if (!geminiIllustrationsEnabled(env)) return { status: "disabled", reason: env.GEMINI_API_KEY ? "GEMINI_ILLUSTRATIONS_OFF_OR_BINDING_MISSING" : "GEMINI_API_KEY_MISSING" };
  try {
    return await run(env, table, id, trace, options);
  } catch (error) {
    const reason = String((error as Error)?.message ?? error).slice(0, 200);
    // Tout incident technique : jamais compté comme un refus éditorial, jamais publié.
    console.error(JSON.stringify({ event: "GEMINI_ILLUSTRATION_ERROR", article: articleKey(table, id), kind: error instanceof EngineUnavailableError ? "unavailable" : "error", reason }));
    trace.push(`gemini: ${reason.slice(0, 120)}`);
    return { status: "unavailable", reason };
  }
}

async function run(env: IllustrationEnv, table: ArticleTable, id: string | number, trace: string[], options: IllustrateOptions): Promise<IllustrationResult> {
  const db = env.DB; const images = env.IMAGES!; const bucket = env.MEDIA_BUCKET!;
  const call = { backfill: options.backfill === true };
  const now = options.now ?? Date.now; const started = now();
  await ensureIllustrationSchema(db);
  const loaded = await loadArticle(db, table, id);
  if (!loaded || !loaded.article.title || loaded.article.content.length < 200) return { status: "unavailable", reason: "ARTICLE_CONTENT_MISSING" };
  const { article, sources } = loaded;
  if (loaded.row.featured_image_locked) return { status: "unavailable", reason: "IMAGE_LOCKED" };
  const key = articleKey(table, id); const hash = await inputHash(article);

  // 1-4. Vérification des faits, analyse et sujet visuel (une seule fois par version du texte).
  const stored = await ensureBrief(env, key, hash, article, sources, call);
  if (!stored) return { status: "unavailable", reason: "BRIEF_UNUSABLE" };
  const brief = withoutPublicScene(stored.brief);
  trace.push(`faits: ${brief.factStatus}`);
  if (brief.factStatus === "unverified" && !stored.approved) return { status: "fact-check", reason: brief.unverifiedClaims.join(" ; ").slice(0, 300) || "CENTRAL_CLAIM_UNSUPPORTED" };

  // Part d'images IA du jour : contrôlée après les faits, dont la vérification reste nécessaire pour publier.
  if (await aiShareReached(env)) return { status: "unavailable", reason: "AI_SHARE_REACHED" };

  // 5-9. Génération, double contrôle, nouvelle tentative avec les défauts relevés.
  const history = (await db.prepare("SELECT id, attempt, status, prompt, model, raw_key, reject_reason, qa_json FROM image_generations WHERE article_key = ? AND input_hash = ? ORDER BY attempt").bind(key, hash).all<GenerationRow>()).results ?? [];
  // Image déjà payée mais pas encore contrôlée (contrôleur en panne) : on la reprend.
  let pending = history.find((row) => row.status === "pending_review" && row.raw_key) ?? null;
  let attempt = history.reduce((max, row) => Math.max(max, row.attempt), 0);
  let feedback = lastIssues(history);
  while (pending || attempt < MAX_ATTEMPTS) {
    if (now() - started > TIME_BUDGET_MS) return { status: "unavailable", reason: "TIME_BUDGET" };
    await options.renewLock?.();
    let row: GenerationRow; let raw: ArrayBuffer | Uint8Array;
    if (pending) {
      row = pending; pending = null;
      const object = await bucket.get(row.raw_key!);
      if (!object) { await reject(db, row.id, "RAW_MISSING", null); continue; }
      raw = await object.arrayBuffer();
    } else {
      if (!(await secondReviewAvailable(env))) return { status: "unavailable", reason: "SECOND_REVIEW_UNAVAILABLE" };
      const { prompt, ...generated } = await generate(env, article, brief, feedback, attempt, call, trace);
      attempt++;
      row = { id: `gen_${crypto.randomUUID()}`, attempt, status: "pending_review", prompt, model: generated.model, raw_key: null, reject_reason: null, qa_json: null };
      if (!generated.bytes) {
        await insertGeneration(db, key, hash, { ...row, status: "rejected", reject_reason: generated.refusal }, generated.cost);
        trace.push(`essai ${attempt}: ${generated.refusal}`);
        continue;
      }
      raw = generated.bytes;
      // Original intact (métadonnées de provenance du fournisseur comprises), hors du chemin public servi par le site.
      row.raw_key = `originals/${key.replace(":", "-")}/${row.id}.${generated.mimeType.includes("png") ? "png" : generated.mimeType.includes("webp") ? "webp" : "jpg"}`;
      await bucket.put(row.raw_key, raw, { httpMetadata: { contentType: generated.mimeType }, customMetadata: { provider: generated.model === CLOUDFLARE_IMAGE_MODEL ? "Cloudflare Workers AI" : "Google Gemini", model: generated.model, ai_generated: "true" } });
      await insertGeneration(db, key, hash, row, generated.cost);
    }

    const defect = await formatDefect(images, raw);
    if (defect) { await reject(db, row.id, defect, null); trace.push(`essai ${row.attempt}: ${defect}`); continue; }
    const copy = await reviewCopy(images, raw);
    const { verdict, model: reviewer } = await scoreImage(env, copy, article, brief, call);
    // Avis absent ou illisible : l'image reste en attente, elle n'est ni validée ni refusée.
    if (!verdict) return { status: "unavailable", reason: "QA_UNUSABLE" };
    const second = verdict.accepted ? await secondOpinion(env, copy, article) : null;
    if (verdict.accepted && !second) return { status: "unavailable", reason: "SECOND_REVIEW_UNAVAILABLE" };
    // Réponse illisible sur cette image : essai perdu (borné à trois), jamais une validation.
    const veto = second === "unusable" ? "SECOND_REVIEW_UNUSABLE" : second && (!second.related || second.misleading || second.lettering) ? `VETO_${!second.related ? "UNRELATED" : second.misleading ? "MISLEADING" : "LETTERING"}` : null;
    const qa = { threshold: MIN_SCORE, reviewer, verdict, second_reviewer: second ? SECOND_REVIEW_MODEL : null, second, checked_at: new Date().toISOString() };
    // Les deux contrôleurs avaient validé une fausse veillée pour un décès (Santos, 31/12/2026) : la règle ne dépend plus d'eux.
    const staged = inventsPublicScene(brief, verdict.observed, second && second !== "unusable" ? second.observed : null);
    if (staged) verdict.issues.unshift("honesty (serious): shows a gathering or an intervention that would pass for news footage; show objects or an empty place, nobody");
    if (!verdict.accepted || veto || staged) {
      const reason = staged ? "INVENTED_PUBLIC_SCENE" : veto ?? verdict.reason;
      await reject(db, row.id, reason, qa, verdict.score);
      feedback = [...verdict.issues, ...(veto && second && second !== "unusable" ? [second.reason] : [])].filter(Boolean).slice(0, 6);
      trace.push(`essai ${row.attempt}: ${verdict.score}/100 ${reason}`);
      continue;
    }
    const saved = await publish(env, table, id, article, brief, row, raw, hash, qa);
    trace.push(`essai ${row.attempt}: ${verdict.score}/100 validée`);
    return { status: "accepted", ...saved, score: verdict.score };
  }
  return { status: "exhausted", reason: `${MAX_ATTEMPTS}_ATTEMPTS_REJECTED` };
}

/** Premier essai : FLUX.2 (Cloudflare) ; suivants : Gemini. L'un prend le relais si l'autre est indisponible. */
async function generate(env: IllustrationEnv, article: ArticleInput, brief: Brief, feedback: string[], done: number, call: { backfill: boolean }, trace: string[]) {
  const gemini = async () => { const prompt = buildImagePrompt(article, brief, feedback); return { prompt, ...await geminiImage(env, prompt, call) }; };
  if (!cloudflareImagesEnabled(env)) return gemini();
  const cloudflare = async () => { const prompt = buildShortPrompt(brief, feedback); return { prompt, ...await cloudflareImage(env, prompt, call) }; };
  const [first, second] = done === 0 ? [cloudflare, gemini] : [gemini, cloudflare];
  try { return await first(); } catch (error) {
    if (!(error instanceof EngineUnavailableError)) throw error;
    trace.push(`relais : ${error.message.slice(0, 80)}`);
    return second();
  }
}

function lastIssues(history: GenerationRow[]): string[] {
  const last = [...history].reverse().find((row) => row.status === "rejected" && row.qa_json);
  try { return last ? (JSON.parse(last.qa_json!) as { verdict: { issues: string[] } }).verdict.issues : []; } catch { return []; }
}

async function insertGeneration(db: D1Database, key: string, hash: string, row: GenerationRow, cost: number) {
  await db.prepare("INSERT INTO image_generations (id, article_key, input_hash, attempt, status, model, prompt, reject_reason, cost_usd, raw_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(row.id, key, hash, row.attempt, row.status, row.model, row.prompt, row.reject_reason, cost, row.raw_key).run();
}
async function reject(db: D1Database, id: string, reason: string, qa: unknown, score: number | null = null) {
  await db.prepare("UPDATE image_generations SET status = 'rejected', reject_reason = ?, qa_json = ?, score = ? WHERE id = ?").bind(reason, qa ? JSON.stringify(qa) : null, score, id).run();
}

export const IMAGE_FIELDS = ["image_url", "featured_image_url", "featured_image_media_id", "image_alt", "image_credit", "image_source", "image_kind", "image_source_url", "image_source_page", "image_strategy", "image_status", "image_search_provider", "image_query"] as const;
export const savePrevious = (db: D1Database, id: number, row: Record<string, unknown>, newUrl: string) => db.prepare(`INSERT INTO image_audits (article_id, image_url, verdict, reasons, action, previous_json, repaired_at) VALUES (?, ?, '{}', '', 'replaced', ?, CURRENT_TIMESTAMP)
  ON CONFLICT(article_id) DO UPDATE SET image_url = excluded.image_url, action = 'replaced',
    previous_json = CASE WHEN ? THEN COALESCE(image_audits.previous_json, excluded.previous_json) ELSE excluded.previous_json END, repaired_at = CURRENT_TIMESTAMP`)
  .bind(id, newUrl, JSON.stringify(Object.fromEntries(IMAGE_FIELDS.map((field) => [field, row[field] ?? null]))), ["editorial", "generated"].includes(String(row.image_kind)) ? 1 : 0); // un visuel maison ne fait pas oublier la photo d'origine

/** Texte alternatif fidèle : ce que l'image montre n'est jamais présenté comme l'événement. */
const altText = (article: ArticleInput) => `Illustration générée par intelligence artificielle pour l'article « ${article.title} »`.slice(0, 250);

async function publish(env: IllustrationEnv, table: ArticleTable, id: string | number, article: ArticleInput, brief: Brief, row: GenerationRow, raw: ArrayBuffer | Uint8Array, hash: string, qa: { verdict: { score: number } }) {
  const sha = await hashBytes((raw instanceof Uint8Array ? raw.slice().buffer : raw) as ArrayBuffer);
  const prefix = `articles/${id}/gen-${sha.slice(0, 16)}`;
  const main = await storeVariants({ IMAGES: env.IMAGES!, MEDIA_BUCKET: env.MEDIA_BUCKET! }, raw, article.category, prefix);
  const publicUrl = `${env.MEDIA_PUBLIC_URL!.replace(/\/$/, "")}/${prefix}/article.webp`;
  // Le texte a pu changer pendant la génération : l'image d'une ancienne version n'est pas publiée.
  const fresh = await loadArticle(env.DB, table, id);
  if (!fresh || await inputHash(fresh.article) !== hash) throw new Error("ARTICLE_CHANGED_DURING_GENERATION");
  if (fresh.row.featured_image_locked) throw new Error("IMAGE_LOCKED");
  const mediaId = `media_${crypto.randomUUID()}`;
  const alt = altText(article);
  const mainHash = await hashBytes(main);
  const results = await env.DB.batch([
    env.DB.prepare(`INSERT INTO media_assets (id, original_source_url, original_source_domain, original_provider, original_result_id, storage_provider, storage_key_original, storage_key_article, storage_key_card, storage_key_thumbnail, public_url_article, mime_type, extension, width, height, aspect_ratio, size_bytes, sha256_hash, title, alt_text, caption, credit, copyright_notice, search_query, normalized_search_query, category, quality_score, relevance_score, rights_status, validation_status, status)
      VALUES (?, ?, 'bobo-news.com', ?, ?, 'r2', ?, ?, ?, ?, ?, 'image/webp', 'webp', 1200, 675, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, ?, 'authorized', 'validated', 'active')`)
      .bind(mediaId, publicUrl, GEMINI_ILLUSTRATION_PROVIDER, row.id, row.raw_key, `${prefix}/article.webp`, `${prefix}/thumb-800.webp`, `${prefix}/thumb-480.webp`, publicUrl, 1200 / 675, main.byteLength, mainHash, article.title, alt, AI_MENTION, AI_MENTION,
        `Création Bobo News — image générée par ${row.model === CLOUDFLARE_IMAGE_MODEL ? "FLUX.2 Klein (Black Forest Labs, Cloudflare Workers AI)" : `${row.model ?? "Google Gemini"} (Google)`}, sans valeur documentaire`, article.category, qa.verdict.score, qa.verdict.score),
    env.DB.prepare(`UPDATE ${table} SET image_url = ?, featured_image_url = ?, featured_image_media_id = ?, image_alt = ?, image_credit = ?, image_source = 'Bobo News (IA)', image_kind = '${GEMINI_ILLUSTRATION_KIND}',
        image_source_url = NULL, image_source_page = NULL, image_search_provider = '${GEMINI_ILLUSTRATION_PROVIDER}', image_strategy = 'v4', image_status = 'ready', image_search_status = 'ready', image_search_completed = 1, image_query = ?,
        publication_blocked_reason = CASE WHEN publication_blocked_reason IN ('FACT_CHECK_REQUIRED', 'FACT_CHECK_PENDING') THEN NULL ELSE publication_blocked_reason END WHERE id = ? AND COALESCE(featured_image_locked, 0) = 0`)
      .bind(publicUrl, publicUrl, mediaId, alt, AI_MENTION, brief.visualSubject.slice(0, 200), id),
    env.DB.prepare("UPDATE image_generations SET status = 'accepted', score = ?, qa_json = ?, media_id = ? WHERE id = ?").bind(qa.verdict.score, JSON.stringify(qa), mediaId, row.id),
    // Article déjà en ligne : l'image remplacée reste récupérable depuis l'administration.
    ...(table === "article_drafts" && fresh.row.status === "published" ? [savePrevious(env.DB, Number(id), fresh.row, publicUrl)] : []),
  ]);
  if (!results[1].meta.changes) throw new Error("IMAGE_LOCKED");
  return { mediaId, publicUrl };
}
