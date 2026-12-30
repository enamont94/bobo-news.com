import type { D1Database } from "@cloudflare/workers-types";
import { acquireLock, extendLock, releaseLock } from "../article-image-pipeline";
import { assignEditorialVisual } from "../editorial-visual";
import { downloadImage } from "../remote-image";
import { readStoredPhoto } from "../stored-photo";
import { GEMINI_ILLUSTRATION_PROVIDER, geminiIllustrationsEnabled, type IllustrationEnv } from "./config";
import { judgePhoto } from "../visual-judge";
import { IMAGE_FIELDS, factStatusOf, illustrateArticle, loadArticle, photoPlanOf, savePrevious, type IllustrationResult } from "./orchestrator";
import { secondOpinion, type SecondOpinion } from "./quality";
import { reviewCopy } from "./render";
import { ensureIllustrationSchema } from "./store";

/** Audit des images déjà publiées, puis remplacement de celles qui posent problème. */
export const AUDITS_PER_RUN = 4;
export const REPAIRS_PER_RUN = 3;
/** Trois échecs propres à l'article, ou vingt-quatre pannes générales. Budget, pause, quota, clé ou modèle refusés : rien n'est compté. */
const FAILURE = 8;
const MAX_FAILURES = 3 * FAILURE;
const failureWeight = (reason: string) => /BUDGET|AI_SHARE|CLOUDFLARE_IMAGE_QUOTA|PAUSED|NO_MODEL|SECOND_REVIEW_UNAVAILABLE|GEMINI_HTTP_40[134]|API.?key/i.test(reason) ? 0 : /GEMINI_(HTTP_(400|5\d\d|408|429)|NETWORK|BODY)|REVIEWER_ERROR|TIME_BUDGET/.test(reason) ? 1 : FAILURE;

export type PublishedImage = {
  id: number; title: string; image_url: string | null; image_kind: string | null; image_credit: string | null; image_source: string | null; featured_image_locked: number | null;
  provider: string | null; rights_status: string | null; duplicate_of: number | null;
};
/** Motifs : les deux premiers trompent le lecteur, ils sont traités d'abord. */
export const REASON_PRIORITY = ["MISLEADING", "UNRELATED", "FALSE_ATTRIBUTION", "NO_IMAGE", "UNREADABLE", "LOOSE_SUBJECT", "THIRD_PARTY_MARK", "DUPLICATE", "RIGHTS_UNVERIFIED", "GENERIC_VISUAL"] as const;
export type AuditReason = typeof REASON_PRIORITY[number];

const AGENCIES = /\b(afp|agence france[- ]presse|reuters|getty|associated press|ap photo|epa|sipa|abaca|maxppp)\b/i;

/** Contrôles certains, sans IA : attribution, droits, doublon, visuel générique. */
export function recordDefects(row: PublishedImage): AuditReason[] {
  if (!row.image_url?.trim()) return ["NO_IMAGE"];
  const reasons: AuditReason[] = [];
  const claim = `${row.image_credit ?? ""} ${row.image_source ?? ""}`;
  if (row.image_kind === "editorial") return ["GENERIC_VISUAL"];
  const generated = row.image_kind === "generated";
  if ((/wikimedia|commons/i.test(claim) && !/wikimedia|openverse/i.test(row.provider ?? "")) || AGENCIES.test(claim) || (generated && !/IA|intelligence artificielle/i.test(claim))) reasons.push("FALSE_ATTRIBUTION");
  if (row.rights_status !== "authorized") reasons.push("RIGHTS_UNVERIFIED");
  // Un portrait d'archive peut servir plusieurs articles (trois au plus, vérifié à la sélection).
  if (row.duplicate_of && !(row.image_kind === "specific" && row.rights_status === "authorized")) reasons.push("DUPLICATE");
  return reasons;
}
export function visualDefects(opinion: SecondOpinion): AuditReason[] {
  return [...(opinion.misleading ? ["MISLEADING" as const] : []), ...(opinion.related ? [] : ["UNRELATED" as const]), ...(opinion.lettering ? ["THIRD_PARTY_MARK" as const] : [])];
}

const PUBLISHED_SQL = `SELECT a.id, a.title, a.image_url, a.image_kind, a.image_credit, a.image_source, a.featured_image_locked, m.original_provider AS provider, m.rights_status,
  (SELECT MIN(b.id) FROM article_drafts b WHERE b.featured_image_media_id = a.featured_image_media_id AND b.status = 'published' AND b.id < a.id) AS duplicate_of
  FROM article_drafts a LEFT JOIN media_assets m ON m.id = a.featured_image_media_id`;

/**
 * Photo de catalogue déjà en ligne : mêmes deux évaluateurs que pour un nouvel article, sur
 * l'original sans notre signature. Une qualité moyenne ne suffit pas à la faire remplacer.
 * `null` : pas d'original conservé, le contrôle visuel général prend le relais.
 */
async function judgePublishedPhoto(env: IllustrationEnv, id: number, article: { title: string; summary: string; content: string; category: string | null }): Promise<AuditReason[] | "unavailable" | null> {
  const media = await env.DB.prepare("SELECT m.storage_key_original AS k, a.image_query AS title, a.image_alt AS alt, a.image_credit AS credit FROM article_drafts a JOIN media_assets m ON m.id = a.featured_image_media_id WHERE a.id = ?").bind(id).first<{ k: string | null; title: string | null; alt: string | null; credit: string | null }>().catch(() => null);
  const file = media?.k && /\/original-/.test(media.k) ? await env.MEDIA_BUCKET!.get(media.k) : null;
  if (!file || !media?.title) return null;
  const year = Number(media.credit?.match(/\((\d{4})\)/)?.[1]) || null;
  const verdict = await judgePhoto(env, await reviewCopy(env.IMAGES!, await file.arrayBuffer()), { ...article, excerpt: article.summary },
    { title: media.title, description: (media.alt ?? "").replace(/^Photo[^:]{0,40} : /, ""), date: year ? String(year) : null, use: /^Photo d'illustration/.test(media.credit ?? "") ? "context" : "archive" },
    { ageYears: year ? Math.max(0, new Date().getUTCFullYear() - year) : null, sameEvent: false, reused: 0, documented: true });
  if (verdict.reason === "EVALUATEUR_QUOTA") return "unavailable";
  // Panne ou réponse illisible : l'article sera repris, jamais déclaré bon sans la fiche du catalogue.
  if (verdict.unavailable) throw new Error(`JUDGE_${verdict.reason}`);
  if (verdict.blocking.length) return ["MISLEADING"];
  // Seulement « lié » : on cherche mieux, sans jamais la remplacer par un pictogramme.
  return verdict.editorial!.subject === "exact" ? [] : [verdict.editorial!.subject === "none" ? "UNRELATED" : "LOOSE_SUBJECT"];
}

/** Une vraie photo d'abord, choisie et contrôlée comme pour un nouvel article ; l'ancienne reste récupérable. */
async function replaceWithPhoto(env: IllustrationEnv, id: number, row: Record<string, unknown>, trace: string[]): Promise<"replaced" | "none" | "later"> {
  const plan = await photoPlanOf(env, "article_drafts", id, false);
  if (!plan) return "none";
  const article = await env.DB.prepare("SELECT title, excerpt, content, category, published_at FROM article_drafts WHERE id = ?").bind(id).first<{ title: string; excerpt: string | null; content: string | null; category: string | null; published_at: string | null }>();
  const engine = await import("../photo-retrofit");
  const { found, technical } = await engine.findPlannedPhoto(env as never, { id, ...article! }, plan, trace);
  if (!found) return technical ? "later" : "none";
  // Verrou posé ou image changée par la rédaction pendant la recherche : on ne touche à rien.
  const current = await env.DB.prepare("SELECT image_url, featured_image_locked FROM article_drafts WHERE id = ?").bind(id).first<{ image_url: string | null; featured_image_locked: number | null }>();
  if (current?.featured_image_locked || current?.image_url !== row.image_url) return "later";
  const stored = await engine.storeFoundPhoto(env as never, id, article!.category, found);
  const fields = engine.photoFields(found.candidate, stored);
  const saved = await env.DB.prepare(`UPDATE article_drafts SET ${Object.keys(fields).map((key) => `${key} = ?`).join(", ")} WHERE id = ? AND COALESCE(featured_image_locked, 0) = 0 AND image_url IS ?`).bind(...Object.values(fields), id, row.image_url ?? null).run();
  if (!saved.meta.changes) return "later";
  await savePrevious(env.DB, id, row, stored.publicUrl).run();
  return "replaced";
}

/** `false` : quota du contrôleur épuisé, l'article sera repris (aucun verdict inventé). */
export async function auditArticle(env: IllustrationEnv, row: PublishedImage): Promise<boolean> {
  const loaded = await loadArticle(env.DB, "article_drafts", row.id);
  if (!loaded) return true;
  const reasons = new Set(recordDefects(row));
  let opinion: SecondOpinion | "unusable" | null = null;
  const catalogue = row.image_url && ["specific", "wikimedia"].includes(row.image_kind ?? "") && env.IMAGES ? await judgePublishedPhoto(env, row.id, loaded.article) : null;
  if (catalogue === "unavailable") return false;
  if (catalogue) catalogue.forEach((reason) => reasons.add(reason));
  else if (row.image_url && row.image_kind !== "editorial" && env.IMAGES) {
    const url = row.image_url.startsWith("/") ? new URL(row.image_url, env.MEDIA_PUBLIC_URL).toString() : row.image_url;
    let copy: { bytes: ArrayBuffer; mimeType: string } | null = null;
    try { copy = await reviewCopy(env.IMAGES, (await readStoredPhoto(env.MEDIA_BUCKET, env.MEDIA_PUBLIC_URL, url) ?? await downloadImage(url)).bytes); }
    catch { reasons.add("UNREADABLE"); }
    if (copy) {
      opinion = await secondOpinion(env, copy, loaded.article, "assist");
      if (!opinion) return false;
      // Réponse illisible : consignée, pour qu'un article ne bloque pas la file de l'audit.
      if (opinion !== "unusable") for (const reason of visualDefects(opinion)) reasons.add(reason);
    }
  }
  const facts = await factStatusOf(env, "article_drafts", row.id, true);
  const held = facts?.status === "unverified" && !facts.approved;
  const action = held ? "fact_check" : !reasons.size ? (opinion === "unusable" ? "unreviewed" : "ok") : row.featured_image_locked ? "locked" : "repair";
  await env.DB.prepare(`INSERT INTO image_audits (article_id, image_url, verdict, reasons, action) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(article_id) DO UPDATE SET image_url = excluded.image_url, verdict = excluded.verdict, reasons = excluded.reasons, action = excluded.action, attempts = 0, checked_at = CURRENT_TIMESTAMP`)
    .bind(row.id, row.image_url, JSON.stringify({ opinion, facts: facts?.status ?? null }), [...reasons].join(","), action).run();
  // Faits à vérifier par la rédaction : une image trompeuse ne reste pas en ligne pendant ce temps.
  if (held && !row.featured_image_locked && HARMFUL.test([...reasons].join())) await useGeneric(env, row.id, loaded.row, "fact_check");
  return true;
}

const HARMFUL = /MISLEADING|UNRELATED|FALSE_ATTRIBUTION|NO_IMAGE|UNREADABLE/;
/** Visuel générique maison, l'ancienne image restant récupérable. */
async function useGeneric(env: IllustrationEnv, id: number, row: Record<string, unknown>, action: string) {
  await assignEditorialVisual(env, "article_drafts", id, { title: String(row.title), category: row.category as string | null, excerpt: row.excerpt as string | null, tags: row.tags as string | null }, { touchUpdatedAt: false });
  const current = await env.DB.prepare("SELECT image_url FROM article_drafts WHERE id = ?").bind(id).first<{ image_url: string }>();
  await env.DB.batch([savePrevious(env.DB, id, row, current!.image_url), env.DB.prepare("UPDATE image_audits SET action = ? WHERE article_id = ?").bind(action, id)]);
}

export async function auditBatch(env: IllustrationEnv, limit = AUDITS_PER_RUN) {
  await ensureIllustrationSchema(env.DB);
  const rows = (await env.DB.prepare(`${PUBLISHED_SQL} LEFT JOIN image_audits i ON i.article_id = a.id
    WHERE a.status = 'published' AND (i.article_id IS NULL OR (i.image_url IS NOT a.image_url AND i.action != 'rolled_back') OR i.action = 'retry') AND COALESCE(m.original_provider, '') != '${GEMINI_ILLUSTRATION_PROVIDER}'
    ORDER BY CASE WHEN i.action = 'retry' THEN i.checked_at ELSE '' END, a.published_at DESC LIMIT ?`).bind(limit).all<PublishedImage>()).results ?? [];
  let audited = 0; let stopped: string | null = null;
  const failed: PublishedImage[] = [];
  for (const row of rows) {
    try {
      if (!(await auditArticle(env, row))) { stopped = "REVIEWER_QUOTA"; break; }
      audited++;
    } catch (error) {
      console.error(JSON.stringify({ event: "IMAGE_AUDIT_ERROR", id: row.id, reason: String((error as Error)?.message ?? error).slice(0, 160) }));
      failed.push(row);
    }
  }
  // L'article en échec passe en fin de file. Il n'est abandonné (contrôle humain) qu'après trois
  // échecs pendant que d'autres réussissent, ou vingt-quatre en tout : une panne passagère ne condamne personne.
  for (const row of failed) {
    await env.DB.prepare(`INSERT INTO image_audits (article_id, image_url, verdict, reasons, action, attempts) VALUES (?, ?, '{}', '', 'retry', ?)
      ON CONFLICT(article_id) DO UPDATE SET image_url = excluded.image_url, attempts = CASE WHEN image_audits.action = 'retry' THEN image_audits.attempts ELSE 0 END + excluded.attempts,
        action = CASE WHEN image_audits.action = 'retry' AND image_audits.attempts + excluded.attempts >= 24 THEN 'unreviewed' ELSE 'retry' END, checked_at = strftime('%Y-%m-%d %H:%M:%f', 'now')`)
      .bind(row.id, row.image_url, audited ? 8 : 1).run();
  }
  return { audited, ...(failed.length ? { failed: failed.length } : {}), ...(stopped ? { stopped } : {}) };
}

export async function nextRepairs(db: D1Database, limit = REPAIRS_PER_RUN): Promise<number[]> {
  const rank = `CASE ${REASON_PRIORITY.map((reason, index) => `WHEN instr(i.reasons, '${reason}') > 0 THEN ${index}`).join(" ")} ELSE 99 END`;
  const rows = await db.prepare(`SELECT i.article_id FROM image_audits i JOIN article_drafts a ON a.id = i.article_id WHERE i.action = 'repair' AND a.status = 'published' AND (i.next_at IS NULL OR i.next_at <= datetime('now'))
    ORDER BY i.attempts / ${FAILURE}, ${rank}, i.attempts, a.published_at DESC LIMIT ?`).bind(limit).all<{ article_id: number }>();
  return (rows.results ?? []).map((row) => row.article_id);
}

/** Image verrouillée ou changée par la rédaction depuis le début : l'article quitte la file, sa décision l'emporte. */
async function editorChanged(db: D1Database, id: number, row: Record<string, unknown>): Promise<boolean> {
  const now = await db.prepare("SELECT image_url, featured_image_locked FROM article_drafts WHERE id = ?").bind(id).first<{ image_url: string | null; featured_image_locked: number | null }>();
  if (!now?.featured_image_locked && now?.image_url === row.image_url) return false;
  await db.prepare("UPDATE image_audits SET action = ?, attempts = 0 WHERE article_id = ?").bind(now?.featured_image_locked ? "locked" : "ok", id).run();
  return true;
}

const postpone = (db: D1Database, id: number, attempts: number, delay: "+2 hours" | "+6 hours") => db.prepare("UPDATE image_audits SET attempts = ?, next_at = datetime('now', ?) WHERE article_id = ?").bind(attempts, delay, id).run();

/** Remplace l'image d'un article publié. L'ancienne fiche est conservée pour un retour arrière. */
export async function repairArticle(env: IllustrationEnv, id: number): Promise<string> {
  await ensureIllustrationSchema(env.DB);
  if (!geminiIllustrationsEnabled(env)) return "disabled";
  const row = await env.DB.prepare(`SELECT title, category, excerpt, tags, status, featured_image_locked, ${IMAGE_FIELDS.join(", ")} FROM article_drafts WHERE id = ?`).bind(id).first<Record<string, unknown>>();
  const audit = await env.DB.prepare("SELECT reasons, action, image_url, attempts FROM image_audits WHERE article_id = ?").bind(id).first<{ attempts: number; reasons: string; action: string; image_url: string | null }>();
  if (!row || row.status !== "published" || audit?.action !== "repair") return "skipped";
  // Image verrouillée ou changée entre-temps : l'article quitte la file au lieu de la bloquer.
  // Une image changée sera auditée de nouveau (son adresse diffère de celle de la fiche).
  if (row.featured_image_locked || audit.image_url !== row.image_url) {
    await env.DB.prepare("UPDATE image_audits SET action = ? WHERE article_id = ?").bind(row.featured_image_locked ? "locked" : "ok", id).run();
    return "skipped";
  }
  const lock = `draft:${id}`;
  if (!(await acquireLock(env.DB, lock))) return "in_progress";
  const trace: string[] = [];
  try {
    // Compté avant de commencer : une exécution interrompue ne peut pas recommencer sans fin.
    await env.DB.prepare("UPDATE image_audits SET attempts = attempts + ? WHERE article_id = ?").bind(FAILURE, id).run();
    const harmful = HARMFUL.test(audit.reasons);
    const photo = await replaceWithPhoto(env, id, row, trace).catch((error) => { trace.push(`photo : ${String((error as Error)?.message ?? error).slice(0, 80)}`); return "none" as const; });
    if (photo === "replaced") {
      console.log(JSON.stringify({ event: "ILLUSTRATION_REPAIR", id, action: "replaced", result: "photo", trace: trace.join(" | ").slice(0, 500) }));
      return "replaced";
    }
    // La rédaction a verrouillé ou changé l'image entre-temps : sa décision l'emporte.
    if (await editorChanged(env.DB, id, row)) return "skipped";
    // Catalogues en panne et image non trompeuse : on reviendra, plutôt que de payer une image IA évitable.
    if (photo === "later" && !harmful) { await postpone(env.DB, id, audit.attempts, "+2 hours"); return "repair"; }
    // Trois pannes sur cet article, exécutions interrompues comprises : on conclut sans nouvel appel.
    const result: IllustrationResult = audit.attempts >= MAX_FAILURES ? { status: "unavailable", reason: "TOO_MANY_FAILURES" } : await illustrateArticle(env, "article_drafts", id, trace, { backfill: true, renewLock: () => extendLock(env.DB, lock) });
    let action = "repair";
    const attempts = audit.attempts + (result.status === "unavailable" ? failureWeight(result.reason) : 0);
    if (result.status !== "accepted" && await editorChanged(env.DB, id, row)) return "skipped";
    if (result.status === "accepted") action = "replaced"; // fiche et image précédente déjà enregistrées avec la publication
    else {
      const outOfBudget = result.status === "unavailable" && /BUDGET_REACHED|AI_SHARE_REACHED|spending cap/i.test(result.reason);
      // Budget ou part d'images IA épuisés (jour ou plafond Google), pas une simple panne : une photo trompeuse n'attend pas en ligne qu'il revienne.
      // L'article reste dans la file pour retrouver une vraie image dès que possible.
      if (harmful && outOfBudget) {
        await useGeneric(env, id, row, "repair");
        await env.DB.prepare("UPDATE image_audits SET reasons = 'GENERIC_VISUAL' WHERE article_id = ?").bind(id).run();
        await postpone(env.DB, id, 0, "+6 hours");
        return "generic";
      }
      if (result.status === "fact-check") action = "fact_check";
      // Trois refus : une image trompeuse, hors sujet ou mal attribuée ne reste pas en ligne pour autant.
      else if (result.status === "exhausted") action = harmful ? "generic" : "kept";
      else if (result.status === "unavailable" && result.reason === "IMAGE_LOCKED") action = "locked";
      else if (attempts >= MAX_FAILURES) action = harmful ? "generic" : "unreviewed";
      if (action !== "repair" && action !== "locked" && harmful) await useGeneric(env, id, row, action);
      else await env.DB.prepare("UPDATE image_audits SET action = ? WHERE article_id = ?").bind(action, id).run();
      await env.DB.prepare("UPDATE image_audits SET attempts = ? WHERE article_id = ?").bind(attempts, id).run();
      // Rien n'est compté pour un budget ou un quota épuisé : l'article laisse la place aux autres.
      // Une panne sur un article sans image trompeuse aussi : le même article revenait toutes les heures.
      if (action === "repair" && (attempts === audit.attempts || !harmful)) await postpone(env.DB, id, attempts, "+6 hours");
    }
    console.log(JSON.stringify({ event: "ILLUSTRATION_REPAIR", id, action, result: result.status, trace: trace.join(" | ").slice(0, 500) }));
    return action;
  } finally { await releaseLock(env.DB, lock); }
}

/** Verrou de la rédaction : aucune étape automatique ne remplace plus l'image. `false` : article introuvable. */
export async function setImageLock(db: D1Database, id: number, locked: boolean): Promise<boolean> {
  await ensureIllustrationSchema(db);
  const result = await db.prepare("UPDATE article_drafts SET featured_image_locked = ? WHERE id = ?").bind(locked ? 1 : 0, id).run();
  if (!result.meta.changes) return false;
  // Déverrouillée, l'image repasse par l'audit.
  await (locked ? db.prepare("UPDATE image_audits SET action = 'locked' WHERE article_id = ? AND action IN ('repair', 'retry')") : db.prepare("DELETE FROM image_audits WHERE article_id = ? AND action = 'locked' AND previous_json IS NULL")).bind(id).run();
  if (!locked) await db.prepare(`UPDATE image_audits SET attempts = 0, action = CASE WHEN (SELECT image_kind FROM article_drafts WHERE id = article_id) != 'generated' THEN 'retry' WHEN reasons = '' THEN 'ok' ELSE 'repair' END WHERE article_id = ? AND action = 'locked'`).bind(id).run();
  return true;
}

export async function rollbackArticle(db: D1Database, id: number): Promise<boolean> {
  const audit = await db.prepare("SELECT previous_json FROM image_audits WHERE article_id = ? AND previous_json IS NOT NULL").bind(id).first<{ previous_json: string }>();
  if (!audit) return false;
  const previous = JSON.parse(audit.previous_json) as Record<string, unknown>;
  await db.batch([
    db.prepare(`UPDATE article_drafts SET ${IMAGE_FIELDS.map((field) => `${field} = ?`).join(", ")} WHERE id = ?`).bind(...IMAGE_FIELDS.map((field) => (previous[field] ?? null) as string | null), id),
    db.prepare("UPDATE image_audits SET action = 'rolled_back', image_url = ?, previous_json = NULL WHERE article_id = ?").bind((previous.image_url ?? null) as string | null, id),
  ]);
  return true;
}
