import { maintenanceAllowed, neuronsUsedToday } from "../../content/workers-ai";
import { auditBatch, nextRepairs, repairArticle, rollbackArticle, setImageLock } from "./audit";
import { MIN_SCORE, geminiIllustrationsEnabled, imageModels, limits, visionModels, type IllustrationEnv } from "./config";
import { aiDailyMax, aiShare, imagesToday } from "./ai-share";
import { articleKey } from "./orchestrator";
import { ensureIllustrationSchema, readEngineBreaker } from "./store";

type Task = { type: string } & Record<string, unknown>;
type Enqueue = (task: Task) => Promise<unknown>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/** Passage horaire : quelques audits, puis les remplacements les plus urgents (un message par article). */
export async function illustrationSweep(env: IllustrationEnv, enqueue: Enqueue) {
  // Les nouveaux articles passent d'abord : l'entretien du catalogue attend si les images vont plus vite que leur part du jour.
  const { used } = await neuronsUsedToday(env.DB);
  if (!maintenanceAllowed(used, Number(env.WORKERS_AI_DAILY_NEURONS) || 10_000)) return { audited: 0, repairs: 0, stopped: "BUDGET_PACED" };
  const audit = await auditBatch(env);
  const repairs = geminiIllustrationsEnabled(env) ? await nextRepairs(env.DB) : [];
  for (const id of repairs) await enqueue({ type: "illustration_repair", article_id: id, created_at: new Date().toISOString() });
  return { ...audit, repairs: repairs.length };
}

async function status(env: IllustrationEnv): Promise<Response> {
  const db = env.DB;
  await ensureIllustrationSchema(db);
  const all = async <T>(sql: string, ...values: unknown[]) => (await db.prepare(sql).bind(...values).all<T>()).results ?? [];
  const day = new Date().toISOString().slice(0, 10);
  const [breaker, budget, month, outcomes, reasons, audits, held, recent, published, manual] = await Promise.all([
    readEngineBreaker(db),
    db.prepare("SELECT spent_usd, backfill_usd, calls FROM image_generation_budget WHERE day = ?").bind(day).first<Record<string, number>>(),
    db.prepare("SELECT COALESCE(SUM(spent_usd), 0) AS usd FROM image_generation_budget WHERE day >= ?").bind(`${day.slice(0, 7)}-01`).first<{ usd: number }>(),
    all("SELECT status, COUNT(*) AS n, ROUND(AVG(score), 1) AS score, ROUND(SUM(cost_usd), 3) AS usd FROM image_generations WHERE created_at >= datetime('now', '-7 days') GROUP BY status"),
    all("SELECT reject_reason AS reason, COUNT(*) AS n FROM image_generations WHERE status = 'rejected' AND created_at >= datetime('now', '-7 days') GROUP BY 1 ORDER BY n DESC LIMIT 12"),
    all("SELECT action, COUNT(*) AS n FROM image_audits GROUP BY action"),
    all(`SELECT b.article_key, b.brief_json, b.created_at, d.id, d.title, d.slug, d.status FROM image_briefs b JOIN article_drafts d ON b.article_key = 'draft:' || d.id
      WHERE (b.fact_status = 'unverified' OR (b.fact_status = 'unsourced' AND d.publication_blocked_reason = 'FACT_CHECK_REQUIRED')) AND b.approved_at IS NULL AND b.rowid = (SELECT MAX(c.rowid) FROM image_briefs c WHERE c.article_key = b.article_key) ORDER BY b.created_at DESC LIMIT 50`),
    all(`SELECT g.id, g.article_key, g.attempt, g.status, g.model, g.score, g.reject_reason, g.cost_usd, g.created_at, d.id AS article_id, d.title, d.slug, m.public_url_article AS image_url
      FROM image_generations g LEFT JOIN article_drafts d ON g.article_key = 'draft:' || d.id LEFT JOIN media_assets m ON m.id = g.media_id ORDER BY g.created_at DESC LIMIT 30`),
    db.prepare("SELECT COUNT(*) AS n FROM article_drafts WHERE status = 'published'").first<{ n: number }>(),
    db.prepare("SELECT COUNT(*) AS n FROM articles WHERE status = 'published'").first<{ n: number }>().catch(() => null),
  ]);
  const repairs = await all("SELECT i.article_id, i.reasons, i.action, i.checked_at, i.repaired_at, a.title, a.slug, a.image_url, a.featured_image_locked AS locked FROM image_audits i JOIN article_drafts a ON a.id = i.article_id WHERE i.action != 'ok' ORDER BY COALESCE(i.repaired_at, i.checked_at) DESC LIMIT 40");
  return json({
    ok: true, enabled: geminiIllustrationsEnabled(env), keyConfigured: Boolean(env.GEMINI_API_KEY), threshold: MIN_SCORE, models: { image: imageModels(env), vision: visionModels(env) },
    breaker: { state: breaker.state, lastError: breaker.lastError ?? null }, limits: limits(env), share: { max: aiShare(env), daily: aiDailyMax(env), ...await imagesToday(db) },
    spend: { day, usd: budget?.spent_usd ?? 0, backfillUsd: budget?.backfill_usd ?? 0, calls: budget?.calls ?? 0, monthUsd: month?.usd ?? 0, estimated: true },
    week: outcomes, rejections: reasons, audits, publishedTotal: published?.n ?? 0, notAudited: manual?.n ?? 0,
    held: held.map((row) => { const { brief_json, ...rest } = row as { brief_json: string }; return { ...rest, claims: (JSON.parse(brief_json) as { unverifiedClaims?: string[] }).unverifiedClaims ?? [] }; }),
    recent, repairs,
  });
}

async function act(env: IllustrationEnv, action: string, body: Record<string, unknown>, enqueue: Enqueue): Promise<Response> {
  await ensureIllustrationSchema(env.DB);
  const created_at = new Date().toISOString();
  if (action === "run") { await enqueue({ type: "illustration_sweep", created_at }); return json({ ok: true, queued: true }, 202); }
  const id = Number(body.articleId);
  if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: "articleId invalide" }, 400);
  const key = articleKey("article_drafts", id);
  if (action === "approve-facts") {
    const result = await env.DB.prepare("UPDATE image_briefs SET approved_at = CURRENT_TIMESTAMP WHERE article_key = ? AND fact_status IN ('unverified', 'unsourced') AND approved_at IS NULL").bind(key).run();
    if (!result.meta.changes) return json({ ok: false, error: "Aucune vérification en attente pour cet article" }, 404);
    await env.DB.batch([
      env.DB.prepare("UPDATE article_drafts SET publication_blocked_reason = NULL, image_search_completed = 0, image_search_locked = 0 WHERE id = ? AND publication_blocked_reason IN ('FACT_CHECK_REQUIRED', 'FACT_CHECK_PENDING')").bind(id),
      env.DB.prepare("UPDATE image_audits SET action = CASE WHEN reasons = '' THEN 'ok' ELSE 'repair' END WHERE article_id = ? AND action = 'fact_check'").bind(id),
    ]);
    const draft = await env.DB.prepare("SELECT status FROM article_drafts WHERE id = ?").bind(id).first<{ status: string }>();
    if (draft?.status !== "published") await enqueue({ type: "image_backfill", article_id: id, source_table: "article_drafts", created_at });
    return json({ ok: true });
  }
  if (action === "regenerate") {
    if (!geminiIllustrationsEnabled(env)) return json({ ok: false, error: "Générateur inactif : ajoutez le secret GEMINI_API_KEY au Worker" }, 409);
    // Nouveau cycle de trois essais demandé par la rédaction ; l'historique est conservé.
    const row = await env.DB.prepare("SELECT status, image_url, featured_image_locked FROM article_drafts WHERE id = ?").bind(id).first<{ status: string; image_url: string | null; featured_image_locked: number | null }>();
    if (row?.status !== "published") return json({ ok: false, error: "Article publié introuvable" }, 404);
    if (row.featured_image_locked) return json({ ok: false, error: "Image verrouillée par la rédaction : déverrouillez-la d’abord" }, 409);
    await env.DB.batch([
      env.DB.prepare("UPDATE image_generations SET input_hash = input_hash || ':' || id WHERE article_key = ?").bind(key),
      env.DB.prepare(`INSERT INTO image_audits (article_id, image_url, verdict, reasons, action) VALUES (?, ?, '{}', 'EDITOR_REQUEST', 'repair')
        ON CONFLICT(article_id) DO UPDATE SET image_url = excluded.image_url, reasons = CASE WHEN image_audits.reasons = '' THEN 'EDITOR_REQUEST' ELSE image_audits.reasons END, action = 'repair', attempts = 0`).bind(id, row.image_url),
    ]);
    await enqueue({ type: "illustration_repair", article_id: id, created_at });
    return json({ ok: true, queued: true }, 202);
  }
  if (action === "lock" || action === "unlock") return await setImageLock(env.DB, id, action === "lock") ? json({ ok: true }) : json({ ok: false, error: "Article introuvable" }, 404);
  if (action === "rollback") return await rollbackArticle(env.DB, id) ? json({ ok: true }) : json({ ok: false, error: "Aucune image précédente" }, 404);
  return json({ ok: false, error: "Action inconnue" }, 404);
}

export const illustrationAdmin = { status, act };
export { repairArticle, setImageLock };
