/**
 * Pilotage : indicateurs clés, statistiques des rédacteurs, analyse par IA
 * et recommandations applicables.
 *
 * Une recommandation « applicable » porte une action d'une liste fermée
 * (ACTION_TYPES), dont les paramètres sont vérifiés ici à partir des données
 * réelles (slug d'un article publié, rubrique officielle…). L'IA ne peut donc
 * jamais déclencher autre chose que ces actions, et rien n'est appliqué sans
 * le « Oui » d'un administrateur. Tout le reste est un conseil, à faire à la main.
 */

export type InsightsEnv = { DB: D1Database; ADMIN_SECRET?: string };
type Context = { request: Request; env: InsightsEnv; url: URL; params: Record<string, string> };
export type ChatFn = (systemPrompt: string, userPrompt: string) => Promise<{ text: string; model?: string }>;

export const CATEGORIES = ["france", "international", "politique", "tech", "sport", "science", "culture"] as const;
const CATEGORY_LABELS: Record<string, string> = { france: "France", international: "International", politique: "Politique", tech: "Tech", sport: "Sport", science: "Science", culture: "Culture" };

export const ACTION_TYPES = ["update_article_seo", "generate_article", "publish_ready_drafts"] as const;
export type ActionType = (typeof ACTION_TYPES)[number];
export type RecommendationAction =
  | { type: "update_article_seo"; slug: string; seoTitle: string; seoDescription: string }
  | { type: "generate_article"; category: string }
  | { type: "publish_ready_drafts" };

export type Recommendation = {
  title: string;
  rationale: string;
  impact: "fort" | "moyen" | "faible";
  action: RecommendationAction | null;
};

// ─── Schéma ─────────────────────────────────────────────────────────────────

let schemaPromise: Promise<void> | null = null;

export function ensureInsightsSchema(env: InsightsEnv) {
  schemaPromise ??= (async () => {
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS insight_reports (
        id TEXT PRIMARY KEY,
        period_days INTEGER NOT NULL,
        metrics_json TEXT NOT NULL,
        summary TEXT NOT NULL,
        highlights_json TEXT NOT NULL DEFAULT '[]',
        source TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `).run();
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS insight_recommendations (
        id TEXT PRIMARY KEY,
        report_id TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        title TEXT NOT NULL,
        rationale TEXT NOT NULL,
        impact TEXT NOT NULL DEFAULT 'moyen',
        action_type TEXT,
        action_json TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        result TEXT,
        created_at TEXT NOT NULL,
        decided_at TEXT
      )
    `).run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_insight_recommendations_report ON insight_recommendations(report_id, position)").run();
    // Vues par article (statistiques des rédacteurs et des articles).
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_traffic_events_slug_type ON traffic_events(article_slug, event_type, created_at)").run().catch(() => undefined);
  })().catch((error) => {
    schemaPromise = null;
    throw error;
  });
  return schemaPromise;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

function isAdmin(context: Context) {
  const secret = context.env.ADMIN_SECRET;
  return Boolean(secret && context.request.headers.get("Authorization") === `Bearer ${secret}`);
}

function periodDays(url: URL) {
  const value = Number(url.searchParams.get("days") ?? 30);
  return [7, 30, 90].includes(value) ? value : 30;
}

const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0);

async function tableExists(env: InsightsEnv, table: string) {
  const row = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").bind(table).first();
  return Boolean(row);
}

// ─── Indicateurs ────────────────────────────────────────────────────────────

/** Articles publiés (table canonique et brouillons publiés), sur une fenêtre de temps. */
function publishedArticlesSql(window: "current" | "previous" | "all") {
  const range = window === "current" ? "published_at >= datetime('now', ?1)"
    : window === "previous" ? "published_at >= datetime('now', ?2) AND published_at < datetime('now', ?1)"
    : "1 = 1";
  return `
    SELECT slug, title, category, published_at FROM articles WHERE status = 'published' AND slug IS NOT NULL AND ${range}
    UNION ALL
    SELECT slug, title, category, published_at FROM article_drafts WHERE status = 'published' AND slug IS NOT NULL AND ${range}
  `;
}

export async function computeMetrics(env: InsightsEnv, days: number) {
  const current = `-${days} days`;
  const previous = `-${days * 2} days`;
  const hasTraffic = await tableExists(env, "traffic_events");
  const hasWriters = await tableExists(env, "writer_submissions");
  const hasPodcasts = await tableExists(env, "podcast_episodes");

  const traffic = async (sinceA: string, sinceB?: string) => {
    if (!hasTraffic) return { pageViews: 0, sessions: 0, visitors: 0 };
    const where = sinceB ? "created_at >= datetime('now', ?2) AND created_at < datetime('now', ?1)" : "created_at >= datetime('now', ?1)";
    const row = await env.DB.prepare(`
      SELECT SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) AS pageViews,
             COUNT(DISTINCT session_id) AS sessions,
             COUNT(DISTINCT CASE WHEN visitor_id NOT LIKE 'anon_%' THEN visitor_id END) AS visitors
      FROM traffic_events WHERE ${where} AND event_type IN ('page_view', 'heartbeat')
    `).bind(sinceA, ...(sinceB ? [sinceB] : [])).first<Record<string, number>>();
    return { pageViews: num(row?.pageViews), sessions: num(row?.sessions), visitors: num(row?.visitors) };
  };

  const [now, before, publishedNow, publishedBefore] = await Promise.all([
    traffic(current),
    traffic(current, previous),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM (${publishedArticlesSql("current")})`).bind(current).first<{ n: number }>(),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM (${publishedArticlesSql("previous")})`).bind(current, previous).first<{ n: number }>(),
  ]);

  const [daily, topArticles, categories, sources, devices, readyDrafts] = await Promise.all([
    hasTraffic
      ? env.DB.prepare("SELECT strftime('%Y-%m-%d', created_at) AS day, COUNT(*) AS views FROM traffic_events WHERE event_type = 'page_view' AND created_at >= datetime('now', ?) GROUP BY day ORDER BY day").bind(current).all<{ day: string; views: number }>()
      : Promise.resolve({ results: [] as Array<{ day: string; views: number }> }),
    hasTraffic
      ? env.DB.prepare(`
          SELECT t.article_slug AS slug, COUNT(*) AS views, MAX(p.title) AS title, MAX(p.category) AS category
          FROM traffic_events t JOIN (${publishedArticlesSql("all")}) p ON p.slug = t.article_slug
          WHERE t.event_type = 'page_view' AND t.created_at >= datetime('now', ?1) AND t.article_slug IS NOT NULL
          GROUP BY t.article_slug ORDER BY views DESC LIMIT 10
        `).bind(current).all<{ slug: string; views: number; title: string; category: string }>()
      : Promise.resolve({ results: [] as Array<{ slug: string; views: number; title: string; category: string }> }),
    env.DB.prepare(`
      SELECT p.category AS category, COUNT(*) AS articles,
        ${hasTraffic ? "(SELECT COUNT(*) FROM traffic_events t WHERE t.event_type = 'page_view' AND t.created_at >= datetime('now', ?1) AND t.category = p.category)" : "0"} AS views
      FROM (${publishedArticlesSql("current")}) p GROUP BY p.category
    `).bind(current).all<{ category: string; articles: number; views: number }>(),
    hasTraffic
      ? env.DB.prepare("SELECT COALESCE(utm_source, referrer_domain, 'Direct') AS source, COUNT(*) AS visits FROM traffic_events WHERE event_type = 'page_view' AND created_at >= datetime('now', ?) GROUP BY source ORDER BY visits DESC LIMIT 6").bind(current).all<{ source: string; visits: number }>()
      : Promise.resolve({ results: [] as Array<{ source: string; visits: number }> }),
    hasTraffic
      ? env.DB.prepare("SELECT COALESCE(device_type, 'inconnu') AS device, COUNT(*) AS views FROM traffic_events WHERE event_type = 'page_view' AND created_at >= datetime('now', ?) GROUP BY device ORDER BY views DESC").bind(current).all<{ device: string; views: number }>()
      : Promise.resolve({ results: [] as Array<{ device: string; views: number }> }),
    env.DB.prepare("SELECT COUNT(*) AS n FROM article_drafts WHERE status = 'draft' AND COALESCE(quality_score, 0) >= 70").first<{ n: number }>().catch(() => ({ n: 0 })),
  ]);

  // Rubriques sans article publié sur la période : elles comptent aussi.
  const byCategory = new Map((categories.results ?? []).map((row) => [row.category, row]));
  const categoryStats = CATEGORIES.map((slug) => {
    const row = byCategory.get(slug);
    const articles = num(row?.articles);
    const views = num(row?.views);
    return { category: slug, label: CATEGORY_LABELS[slug], articles, views, viewsPerArticle: articles ? Math.round(views / articles) : 0 };
  });

  const podcastPlays = hasPodcasts ? num((await env.DB.prepare("SELECT SUM(play_count) AS n FROM podcast_episodes").first<{ n: number }>())?.n) : 0;
  const writers = hasWriters ? await computeWriterStats(env, days) : [];
  const articlesNow = num(publishedNow?.n);

  return {
    periodDays: days,
    generatedAt: new Date().toISOString(),
    kpis: {
      pageViews: { value: now.pageViews, previous: before.pageViews },
      sessions: { value: now.sessions, previous: before.sessions },
      visitors: { value: now.visitors, previous: before.visitors },
      articlesPublished: { value: articlesNow, previous: num(publishedBefore?.n) },
      viewsPerArticle: { value: articlesNow ? Math.round(now.pageViews / articlesNow) : 0, previous: num(publishedBefore?.n) ? Math.round(before.pageViews / num(publishedBefore?.n)) : 0 },
      podcastPlays: { value: podcastPlays, previous: null as number | null },
    },
    daily: daily.results ?? [],
    topArticles: (topArticles.results ?? []).map((row) => ({ ...row, views: num(row.views) })),
    categories: categoryStats,
    sources: sources.results ?? [],
    devices: devices.results ?? [],
    readyDrafts: num(readyDrafts?.n),
    writers,
  };
}

export type Metrics = Awaited<ReturnType<typeof computeMetrics>>;

// ─── Rédacteurs ─────────────────────────────────────────────────────────────

export async function computeWriterStats(env: InsightsEnv, days: number) {
  const since = `-${days} days`;
  const hasTraffic = await tableExists(env, "traffic_events");
  const { results } = await env.DB.prepare(`
    SELECT w.id, w.name, w.email, w.active, w.created_at, w.last_login_at,
      (SELECT COUNT(*) FROM writer_submissions s WHERE s.writer_id = w.id AND s.status = 'published') AS published_total,
      (SELECT COUNT(*) FROM writer_submissions s WHERE s.writer_id = w.id AND s.status = 'published' AND s.published_at >= datetime('now', ?1)) AS published_period,
      (SELECT COUNT(*) FROM writer_submissions s WHERE s.writer_id = w.id AND s.status = 'submitted') AS pending,
      (SELECT COUNT(*) FROM writer_submissions s WHERE s.writer_id = w.id AND s.status = 'changes_requested') AS changes_requested,
      ${hasTraffic ? `(SELECT COUNT(*) FROM traffic_events t JOIN writer_submissions s ON s.article_slug = t.article_slug
         WHERE s.writer_id = w.id AND s.status = 'published' AND t.event_type = 'page_view' AND t.created_at >= datetime('now', ?1))` : "0"} AS views_period,
      ${hasTraffic ? `(SELECT COUNT(*) FROM traffic_events t JOIN writer_submissions s ON s.article_slug = t.article_slug
         WHERE s.writer_id = w.id AND s.status = 'published' AND t.event_type = 'page_view')` : "0"} AS views_total,
      (SELECT MAX(s.published_at) FROM writer_submissions s WHERE s.writer_id = w.id AND s.status = 'published') AS last_published_at
    FROM writers w ORDER BY views_period DESC, w.created_at DESC
  `).bind(since).all<Record<string, string | number | null>>();

  const best = hasTraffic
    ? (await env.DB.prepare(`
        SELECT s.writer_id AS writerId, s.article_slug AS slug, s.title AS title, COUNT(t.id) AS views
        FROM writer_submissions s JOIN traffic_events t ON t.article_slug = s.article_slug AND t.event_type = 'page_view' AND t.created_at >= datetime('now', ?1)
        WHERE s.status = 'published' GROUP BY s.writer_id, s.article_slug ORDER BY views DESC
      `).bind(since).all<{ writerId: string; slug: string; title: string; views: number }>()).results ?? []
    : [];
  const bestByWriter = new Map<string, { slug: string; title: string; views: number }>();
  for (const row of best) if (!bestByWriter.has(row.writerId)) bestByWriter.set(row.writerId, { slug: row.slug, title: row.title, views: num(row.views) });

  return (results ?? []).map((row) => {
    const publishedTotal = num(row.published_total);
    const viewsTotal = num(row.views_total);
    return {
      id: String(row.id),
      name: String(row.name),
      email: String(row.email),
      active: Boolean(row.active),
      createdAt: row.created_at as string,
      lastLoginAt: (row.last_login_at as string | null) ?? null,
      lastPublishedAt: (row.last_published_at as string | null) ?? null,
      publishedTotal,
      publishedPeriod: num(row.published_period),
      pending: num(row.pending),
      changesRequested: num(row.changes_requested),
      viewsPeriod: num(row.views_period),
      viewsTotal,
      viewsPerArticle: publishedTotal ? Math.round(viewsTotal / publishedTotal) : 0,
      bestArticle: bestByWriter.get(String(row.id)) ?? null,
    };
  });
}

export async function writerStatsHandler(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureInsightsSchema(context.env);
  if (!(await tableExists(context.env, "writers"))) return json({ ok: true, writers: [] });
  return json({ ok: true, periodDays: periodDays(context.url), writers: await computeWriterStats(context.env, periodDays(context.url)) });
}

export async function metricsHandler(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureInsightsSchema(context.env);
  return json({ ok: true, metrics: await computeMetrics(context.env, periodDays(context.url)) });
}

// ─── Analyse IA ─────────────────────────────────────────────────────────────

export const INSIGHTS_SYSTEM_PROMPT = `Tu es le directeur de la stratégie éditoriale et de l'audience de Bobo News, un média d'information français.
Tu analyses les indicateurs fournis et tu proposes des recommandations concrètes.

Règles :
- Appuie-toi UNIQUEMENT sur les chiffres fournis. N'invente aucun chiffre, aucune tendance, aucun article.
- Si les données sont trop faibles pour conclure (peu de vues), dis-le simplement.
- Français clair, phrases courtes, sans jargon (pas de « KPI », « engagement », « funnel »).
- 3 à 6 recommandations, de la plus utile à la moins utile.

Chaque recommandation peut porter UNE action automatique parmi cette liste, ou "action": null si c'est un conseil à appliquer à la main :
1. {"type":"update_article_seo","slug":"<slug exact d'un article de la liste>","seoTitle":"<55 à 70 caractères>","seoDescription":"<120 à 160 caractères>"}
   Pour réécrire le titre et la description de partage d'un article existant (fidèles à son sujet, sans exagération ni clic facile).
2. {"type":"generate_article","category":"<france|international|politique|tech|sport|science|culture>"}
   Pour rédiger un article de plus dans une rubrique qui attire des lecteurs mais manque d'articles.
3. {"type":"publish_ready_drafts"}
   Seulement si des brouillons sont prêts (readyDrafts > 0).

Réponds uniquement par un objet JSON valide, sans texte autour :
{"summary":"3 à 5 phrases","highlights":["constat chiffré", "..."],"recommendations":[{"title":"verbe à l'infinitif, court","rationale":"pourquoi, avec les chiffres","impact":"fort|moyen|faible","action":{...} ou null}]}`;

function compactMetrics(metrics: Metrics) {
  return {
    periode_jours: metrics.periodDays,
    indicateurs: metrics.kpis,
    vues_par_jour: metrics.daily,
    rubriques: metrics.categories,
    articles_les_plus_lus: metrics.topArticles.map(({ slug, title, views, category }) => ({ slug, titre: title, vues: views, rubrique: category })),
    provenance: metrics.sources,
    appareils: metrics.devices,
    readyDrafts: metrics.readyDrafts,
    redacteurs: metrics.writers.map((writer) => ({ nom: writer.name, publies_periode: writer.publishedPeriod, vues_periode: writer.viewsPeriod, en_attente: writer.pending })),
  };
}

function clean(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Garde uniquement des actions de la liste, avec des paramètres vérifiés sur les données. */
export function validateAction(raw: unknown, metrics: Metrics): RecommendationAction | null {
  if (!raw || typeof raw !== "object") return null;
  const action = raw as Record<string, unknown>;
  switch (action.type) {
    case "update_article_seo": {
      const slug = clean(action.slug, 200);
      const seoTitle = clean(action.seoTitle, 110);
      const seoDescription = clean(action.seoDescription, 300);
      if (!metrics.topArticles.some((article) => article.slug === slug)) return null;
      if (seoTitle.length < 20 || seoDescription.length < 60) return null;
      return { type: "update_article_seo", slug, seoTitle, seoDescription };
    }
    case "generate_article": {
      const category = clean(action.category, 30).toLowerCase();
      return (CATEGORIES as readonly string[]).includes(category) ? { type: "generate_article", category } : null;
    }
    case "publish_ready_drafts":
      return metrics.readyDrafts > 0 ? { type: "publish_ready_drafts" } : null;
    default:
      return null;
  }
}

export function parseInsightsResponse(text: string, metrics: Metrics): { summary: string; highlights: string[]; recommendations: Recommendation[] } | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(match[0]) as Record<string, unknown>;
  } catch {
    return null;
  }
  const summary = clean(parsed.summary, 1200);
  if (!summary) return null;
  const highlights = (Array.isArray(parsed.highlights) ? parsed.highlights : []).map((item) => clean(item, 300)).filter(Boolean).slice(0, 6);
  const recommendations = (Array.isArray(parsed.recommendations) ? parsed.recommendations : [])
    .map((item): Recommendation | null => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const title = clean(record.title, 160);
      const rationale = clean(record.rationale, 600);
      if (!title || !rationale) return null;
      const impact = record.impact === "fort" || record.impact === "faible" ? record.impact : "moyen";
      return { title, rationale, impact, action: validateAction(record.action, metrics) };
    })
    .filter((item): item is Recommendation => Boolean(item))
    .slice(0, 6);
  return { summary, highlights, recommendations };
}

/** Recommandations calculées sans IA (secours si aucun moteur ne répond). */
export function ruleBasedInsights(metrics: Metrics) {
  const recommendations: Recommendation[] = [];
  const pv = metrics.kpis.pageViews;
  const trend = pv.previous ? Math.round(((pv.value - pv.previous) / pv.previous) * 100) : null;
  if (metrics.readyDrafts > 0) {
    recommendations.push({ title: "Publier les brouillons prêts", rationale: `${metrics.readyDrafts} brouillon(s) relu(s) attendent d'être publiés.`, impact: "moyen", action: { type: "publish_ready_drafts" } });
  }
  const withArticles = metrics.categories.filter((category) => category.articles > 0);
  const strongest = [...withArticles].sort((a, b) => b.viewsPerArticle - a.viewsPerArticle)[0];
  if (strongest && strongest.viewsPerArticle > 0) {
    recommendations.push({ title: `Renforcer la rubrique ${strongest.label}`, rationale: `C'est la rubrique la plus lue par article (${strongest.viewsPerArticle} vues par article pour ${strongest.articles} article(s)).`, impact: "moyen", action: { type: "generate_article", category: strongest.category } });
  }
  const empty = metrics.categories.filter((category) => category.articles === 0);
  if (empty.length) {
    recommendations.push({ title: `Alimenter la rubrique ${empty[0].label}`, rationale: `Aucun article publié dans cette rubrique sur les ${metrics.periodDays} derniers jours.`, impact: "faible", action: { type: "generate_article", category: empty[0].category } });
  }
  const summary = pv.value
    ? `${pv.value.toLocaleString("fr-FR")} pages vues sur ${metrics.periodDays} jours${trend !== null ? ` (${trend >= 0 ? "+" : ""}${trend} % par rapport à la période précédente)` : ""}, pour ${metrics.kpis.articlesPublished.value} article(s) publié(s).`
    : `Pas encore assez de visites mesurées sur ${metrics.periodDays} jours pour tirer des conclusions.`;
  return { summary, highlights: [] as string[], recommendations };
}

export async function generateInsightsHandler(context: Context, chat: ChatFn) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureInsightsSchema(context.env);
  const body = (await context.request.json().catch(() => ({}))) as { days?: number };
  const days = [7, 30, 90].includes(Number(body.days)) ? Number(body.days) : 30;
  const metrics = await computeMetrics(context.env, days);

  let analysis = null as ReturnType<typeof parseInsightsResponse>;
  let source = "calcul automatique (IA indisponible)";
  try {
    const response = await chat(INSIGHTS_SYSTEM_PROMPT, `Indicateurs de Bobo News (JSON) :\n${JSON.stringify(compactMetrics(metrics))}`);
    analysis = parseInsightsResponse(response.text, metrics);
    if (analysis) source = "analyse IA";
  } catch (error) {
    console.error(JSON.stringify({ stage: "insights", event: "ai_failed", error: error instanceof Error ? error.message : String(error) }));
  }
  const result = analysis ?? ruleBasedInsights(metrics);

  const reportId = crypto.randomUUID();
  const now = new Date().toISOString();
  await context.env.DB.batch([
    context.env.DB.prepare("INSERT INTO insight_reports (id, period_days, metrics_json, summary, highlights_json, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(reportId, days, JSON.stringify(metrics), result.summary, JSON.stringify(result.highlights), source, now),
    ...result.recommendations.map((recommendation, index) =>
      context.env.DB.prepare("INSERT INTO insight_recommendations (id, report_id, position, title, rationale, impact, action_type, action_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)")
        .bind(crypto.randomUUID(), reportId, index, recommendation.title, recommendation.rationale, recommendation.impact, recommendation.action?.type ?? null, recommendation.action ? JSON.stringify(recommendation.action) : null, now)),
  ]);
  return json({ ok: true, report: await loadReport(context.env, reportId) });
}

type ReportRow = { id: string; period_days: number; metrics_json: string; summary: string; highlights_json: string; source: string; created_at: string };
type RecommendationRow = { id: string; report_id: string; position: number; title: string; rationale: string; impact: string; action_type: string | null; action_json: string | null; status: string; result: string | null; created_at: string; decided_at: string | null };

function presentRecommendation(row: RecommendationRow) {
  return {
    id: row.id,
    title: row.title,
    rationale: row.rationale,
    impact: row.impact,
    action: row.action_json ? (JSON.parse(row.action_json) as RecommendationAction) : null,
    status: row.status,
    result: row.result,
    decidedAt: row.decided_at,
  };
}

async function loadReport(env: InsightsEnv, id?: string) {
  const report = id
    ? await env.DB.prepare("SELECT * FROM insight_reports WHERE id = ?").bind(id).first<ReportRow>()
    : await env.DB.prepare("SELECT * FROM insight_reports ORDER BY created_at DESC LIMIT 1").first<ReportRow>();
  if (!report) return null;
  const { results } = await env.DB.prepare("SELECT * FROM insight_recommendations WHERE report_id = ? ORDER BY position").bind(report.id).all<RecommendationRow>();
  return {
    id: report.id,
    periodDays: report.period_days,
    summary: report.summary,
    highlights: JSON.parse(report.highlights_json) as string[],
    source: report.source,
    createdAt: report.created_at,
    metrics: JSON.parse(report.metrics_json) as Metrics,
    recommendations: (results ?? []).map(presentRecommendation),
  };
}

export async function latestInsightsHandler(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureInsightsSchema(context.env);
  const { results } = await context.env.DB.prepare(`
    SELECT r.*, p.created_at AS report_date FROM insight_recommendations r JOIN insight_reports p ON p.id = r.report_id
    WHERE r.status IN ('applied', 'dismissed', 'failed', 'done') ORDER BY r.decided_at DESC LIMIT 20
  `).all<RecommendationRow>();
  return json({ ok: true, report: await loadReport(context.env), history: (results ?? []).map(presentRecommendation) });
}

/**
 * Décision sur une recommandation. « claim » réserve l'application (une seule
 * fois, même si deux personnes cliquent) ; « applied » / « failed » enregistrent
 * le résultat ; « dismissed » = Non ; « done » = conseil appliqué à la main.
 */
export async function decideRecommendationHandler(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureInsightsSchema(context.env);
  const body = (await context.request.json().catch(() => ({}))) as { decision?: string; result?: string };
  const transitions: Record<string, string[]> = { claim: ["pending"], applied: ["applying"], failed: ["applying"], dismissed: ["pending"], done: ["pending"] };
  const decision = body.decision ?? "";
  const allowed = transitions[decision];
  if (!allowed) return json({ ok: false, error: "Décision inconnue." }, 400);
  const status = decision === "claim" ? "applying" : decision;
  const result = await context.env.DB.prepare(
    `UPDATE insight_recommendations SET status = ?, result = COALESCE(?, result), decided_at = ? WHERE id = ? AND status IN (${allowed.map(() => "?").join(", ")})`,
  ).bind(status, clean(body.result, 500) || null, new Date().toISOString(), context.params.id, ...allowed).run();
  const row = await context.env.DB.prepare("SELECT * FROM insight_recommendations WHERE id = ?").bind(context.params.id).first<RecommendationRow>();
  if (!row) return json({ ok: false, error: "Recommandation introuvable." }, 404);
  if (!result.meta.changes) return json({ ok: false, error: "Cette recommandation a déjà été traitée.", recommendation: presentRecommendation(row) }, 409);
  return json({ ok: true, recommendation: presentRecommendation(row) });
}
