/**
 * Catégories côté Worker : registre officiel (@bobo/categories) + réglages d'administration
 * (table `categories`), statistiques préagrégées (table `category_stats`) et pilotage de la
 * couverture éditoriale.
 *
 * Budget D1 : les réglages sont mis en cache 60 s en mémoire ; les statistiques sont calculées
 * par un seul GROUP BY par table (servi par les index sur `category`) et stockées dans
 * `category_stats`, lues ensuite en une requête par le dashboard. Aucune requête par catégorie.
 */
import {
  CATEGORY_REGISTRY,
  REGISTRY_VERSION,
  coverageReport,
  getCategory,
  normalizeText,
  resolveCategory,
  type CategoryDefinition,
  type CategoryId,
  type Subcategory,
} from "@bobo/categories";

type Ctx = { request: Request; env: { DB: D1Database; ADMIN_SECRET?: string }; url: URL; params: Record<string, string> };

export interface EffectiveCategory extends CategoryDefinition {
  /** Règles supplémentaires saisies dans l'administration. */
  extraKeywords: string[];
}

interface SettingsRow {
  id: string;
  label: string | null;
  is_active: number | null;
  display_order: number | null;
  daily_target: number | null;
  extra_keywords: string | null;
  subcategories_json: string | null;
}

let cache: { at: number; list: EffectiveCategory[] } | null = null;
const TTL_MS = 60_000;

function parseList<T>(raw: string | null, guard: (v: unknown) => v is T): T[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter(guard) : [];
  } catch {
    return [];
  }
}
const isString = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isSub = (v: unknown): v is Subcategory =>
  Boolean(v && typeof v === "object" && isString((v as Subcategory).id) && isString((v as Subcategory).label) && Array.isArray((v as Subcategory).keywords));

/** Fusion registre + réglages : seules les 15 catégories du registre existent, jamais plus. */
export function mergeSettings(rows: SettingsRow[]): EffectiveCategory[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return CATEGORY_REGISTRY.map((c) => {
    const r = byId.get(c.id);
    const subs = r ? parseList(r.subcategories_json, isSub) : [];
    return {
      ...c,
      active: r?.is_active == null ? c.active : r.is_active === 1,
      order: r?.display_order ?? c.order,
      dailyTarget: r?.daily_target ?? c.dailyTarget,
      subcategories: subs.length ? subs.map((s) => ({ ...s, keywords: s.keywords.map((k) => normalizeText(String(k))).filter(Boolean) })) : c.subcategories,
      extraKeywords: r ? parseList(r.extra_keywords, isString).map(normalizeText) : [],
    };
  }).sort((a, b) => a.order - b.order);
}

export async function loadCategories(db: D1Database, fresh = false): Promise<EffectiveCategory[]> {
  if (!fresh && cache && Date.now() - cache.at < TTL_MS) return cache.list;
  let rows: SettingsRow[] = [];
  try {
    rows = (await db.prepare("SELECT id, label, is_active, display_order, daily_target, extra_keywords, subcategories_json FROM categories").all<SettingsRow>()).results ?? [];
  } catch {
    // Migration 0018 pas encore appliquée : registre seul.
  }
  const list = mergeSettings(rows);
  cache = { at: Date.now(), list };
  return list;
}

export function invalidateCategories() {
  cache = null;
}

export async function categoryTargets(db: D1Database): Promise<Record<CategoryId, number>> {
  const list = await loadCategories(db);
  return Object.fromEntries(list.map((c) => [c.id, c.active ? c.dailyTarget : 0])) as Record<CategoryId, number>;
}

export async function classificationOverrides(db: D1Database) {
  const list = await loadCategories(db);
  return Object.fromEntries(list.map((c) => [c.id, { active: c.active, extraKeywords: c.extraKeywords }])) as Partial<Record<CategoryId, { active?: boolean; extraKeywords?: string[] }>>;
}

/** Charge utile publique (site, Studio, réseaux sociaux) : la même pour tous. */
export function publicPayload(list: EffectiveCategory[]) {
  return {
    version: REGISTRY_VERSION,
    categories: list.map((c) => ({
      id: c.id,
      slug: c.slug,
      label: c.label,
      description: c.description,
      icon: c.icon,
      color: c.color,
      order: c.order,
      active: c.active,
      dailyTarget: c.dailyTarget,
      hashtags: c.hashtags,
      aliases: c.aliases,
      subcategories: c.subcategories.map((s) => ({ id: s.id, label: s.label })),
    })),
  };
}

function json(data: unknown, status = 200, cacheSeconds = 0) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": cacheSeconds ? `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}` : "no-store",
      "access-control-allow-origin": "*",
    },
  });
}

function isAdmin(ctx: Ctx) {
  const secret = ctx.env.ADMIN_SECRET;
  return Boolean(secret && ctx.request.headers.get("Authorization") === `Bearer ${secret}`);
}

/** GET /api/categories — registre effectif (mis en cache 5 min par le CDN). */
export async function publicCategoriesHandler(ctx: Ctx) {
  return json({ ok: true, ...publicPayload(await loadCategories(ctx.env.DB)) }, 200, 300);
}

// ─── Statistiques préagrégées ───────────────────────────────────────────────

interface StatRow {
  category: string | null;
  published: number;
  drafts: number;
  published_today: number;
  scheduled: number;
  blocked: number;
  review: number;
  last_published_at: string | null;
  published_7d: number;
}

/**
 * Recalcule `category_stats` : un GROUP BY sur article_drafts, un sur articles, un sur les
 * clusters récents (sujets candidats), puis 15 upserts en un seul batch.
 */
export async function refreshCategoryStats(db: D1Database) {
  const today = new Date(Date.now() + 3600_000).toISOString().slice(0, 10); // approx. Europe/Paris
  const agg = (table: string, extra: string) => `SELECT category,
      SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
      SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS drafts,
      SUM(CASE WHEN status = 'published' AND substr(published_at, 1, 10) = ? THEN 1 ELSE 0 END) AS published_today,
      SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) AS scheduled,
      SUM(CASE WHEN status = 'draft' AND COALESCE(publication_blocked_reason, '') <> '' AND created_at >= datetime('now', '-2 days') THEN 1 ELSE 0 END) AS blocked,
      ${extra} AS review,
      MAX(CASE WHEN status = 'published' THEN published_at END) AS last_published_at,
      SUM(CASE WHEN status = 'published' AND published_at >= datetime('now', '-7 days') THEN 1 ELSE 0 END) AS published_7d
    FROM ${table} GROUP BY category`;
  const [drafts, articles, clusters] = await db.batch([
    db.prepare(agg("article_drafts", "SUM(CASE WHEN category_review = 1 AND status <> 'published' THEN 1 ELSE 0 END)")).bind(today),
    db.prepare(agg("articles", "0")).bind(today),
    db.prepare("SELECT category, COUNT(*) AS n FROM clusters WHERE created_at >= datetime('now', '-1 day') GROUP BY category"),
  ]);
  const totals = new Map<CategoryId, Omit<StatRow, "category"> & { candidates: number }>();
  const blank = () => ({ published: 0, drafts: 0, published_today: 0, scheduled: 0, blocked: 0, review: 0, last_published_at: null as string | null, published_7d: 0, candidates: 0 });
  for (const row of [...((drafts.results ?? []) as unknown as StatRow[]), ...((articles.results ?? []) as unknown as StatRow[])]) {
    const id = resolveCategory(row.category);
    if (!id) continue;
    const t = totals.get(id) ?? blank();
    t.published += Number(row.published ?? 0);
    t.drafts += Number(row.drafts ?? 0);
    t.published_today += Number(row.published_today ?? 0);
    t.scheduled += Number(row.scheduled ?? 0);
    t.blocked += Number(row.blocked ?? 0);
    t.review += Number(row.review ?? 0);
    t.published_7d += Number(row.published_7d ?? 0);
    if (row.last_published_at && (!t.last_published_at || row.last_published_at > t.last_published_at)) t.last_published_at = row.last_published_at;
    totals.set(id, t);
  }
  for (const row of (clusters.results ?? []) as Array<{ category: string | null; n: number }>) {
    const id = resolveCategory(row.category);
    if (!id) continue;
    const t = totals.get(id) ?? blank();
    t.candidates += Number(row.n ?? 0);
    totals.set(id, t);
  }
  await db.batch(
    CATEGORY_REGISTRY.map((c) => {
      const t = totals.get(c.id) ?? blank();
      return db
        .prepare(`INSERT INTO category_stats (category, published, drafts, published_today, scheduled, blocked, review, last_published_at, published_7d, candidates, computed_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(category) DO UPDATE SET published = excluded.published, drafts = excluded.drafts, published_today = excluded.published_today,
            scheduled = excluded.scheduled, blocked = excluded.blocked, review = excluded.review, last_published_at = excluded.last_published_at,
            published_7d = excluded.published_7d, candidates = excluded.candidates, computed_at = excluded.computed_at`)
        .bind(c.id, t.published, t.drafts, t.published_today, t.scheduled, t.blocked, t.review, t.last_published_at, t.published_7d, t.candidates);
    }),
  );
  return totals;
}

/** Rafraîchissement opportuniste (au plus toutes les 10 min) appelé par le cron. */
let lastRefresh = 0;
export async function maybeRefreshCategoryStats(db: D1Database) {
  if (Date.now() - lastRefresh < 10 * 60_000) return false;
  lastRefresh = Date.now();
  try {
    const row = await db.prepare("SELECT computed_at FROM category_stats ORDER BY computed_at DESC LIMIT 1").first<{ computed_at: string }>();
    if (row && Date.parse(row.computed_at.replace(" ", "T") + "Z") > Date.now() - 10 * 60_000) return false;
    await refreshCategoryStats(db);
    return true;
  } catch {
    return false;
  }
}

function parisHour() {
  return Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: "Europe/Paris" }).format(new Date()));
}

/** GET /admin/categories — tableau de bord unique (réglages + statistiques + couverture). */
export async function adminCategoriesHandler(ctx: Ctx) {
  if (!isAdmin(ctx)) return json({ ok: false, error: "Unauthorized" }, 401);
  if (ctx.url.searchParams.get("refresh") === "1") await refreshCategoryStats(ctx.env.DB);
  const list = await loadCategories(ctx.env.DB, true);
  let stats = ((await ctx.env.DB.prepare("SELECT * FROM category_stats").all<Record<string, unknown>>()).results ?? []) as Array<Record<string, unknown>>;
  if (!stats.length) {
    await refreshCategoryStats(ctx.env.DB);
    stats = ((await ctx.env.DB.prepare("SELECT * FROM category_stats").all<Record<string, unknown>>()).results ?? []) as Array<Record<string, unknown>>;
  }
  const byId = new Map(stats.map((s) => [String(s.category), s]));
  const titles = ((await ctx.env.DB.prepare("SELECT category, title FROM article_drafts WHERE status = 'published' AND published_at >= datetime('now', '-1 day') ORDER BY published_at DESC LIMIT 200").all<{ category: string; title: string }>()).results ?? [])
    .map((r) => ({ category: resolveCategory(r.category), title: r.title }))
    .filter((r): r is { category: CategoryId; title: string } => Boolean(r.category));
  const coverage = coverageReport({
    hour: parisHour(),
    published: Object.fromEntries(list.map((c) => [c.id, Number(byId.get(c.id)?.published_today ?? 0)])),
    candidates: Object.fromEntries(list.map((c) => [c.id, Number(byId.get(c.id)?.candidates ?? 0)])),
    targets: Object.fromEntries(list.map((c) => [c.id, c.dailyTarget])),
    active: Object.fromEntries(list.map((c) => [c.id, c.active])),
    titles,
  });
  const rowById = new Map(coverage.rows.map((r) => [r.category, r]));
  const totalPublished = stats.reduce((s, r) => s + Number(r.published ?? 0), 0);
  return json({
    ok: true,
    version: REGISTRY_VERSION,
    computedAt: stats[0]?.computed_at ?? null,
    categories: list.map((c) => {
      const s = byId.get(c.id) ?? {};
      return {
        ...publicPayload([c]).categories[0],
        keywords: c.keywords,
        extraKeywords: c.extraKeywords,
        subcategoriesDetail: c.subcategories,
        stats: {
          published: Number(s.published ?? 0),
          drafts: Number(s.drafts ?? 0),
          publishedToday: Number(s.published_today ?? 0),
          scheduled: Number(s.scheduled ?? 0),
          blocked: Number(s.blocked ?? 0),
          review: Number(s.review ?? 0),
          lastPublishedAt: (s.last_published_at as string | null) ?? null,
          published7d: Number(s.published_7d ?? 0),
          candidates: Number(s.candidates ?? 0),
          share: totalPublished ? Math.round((Number(s.published ?? 0) / totalPublished) * 1000) / 10 : 0,
        },
        coverage: rowById.get(c.id) ?? null,
      };
    }),
    priorities: coverage.priorities,
    redundant: coverage.redundant,
  });
}

/** PATCH /admin/categories/:id — objectifs, ordre, statut, sous-catégories, règles. */
export async function adminUpdateCategoryHandler(ctx: Ctx) {
  if (!isAdmin(ctx)) return json({ ok: false, error: "Unauthorized" }, 401);
  const def = getCategory(ctx.params.id);
  if (!def) return json({ ok: false, error: "Catégorie inconnue : seules les catégories du registre officiel existent." }, 404);
  const body = (await ctx.request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json({ ok: false, error: "Corps JSON attendu" }, 400);
  const sets: string[] = [];
  const binds: unknown[] = [];
  if (body.dailyTarget !== undefined) {
    const n = Number(body.dailyTarget);
    if (!Number.isInteger(n) || n < 0 || n > 50) return json({ ok: false, error: "Objectif quotidien entre 0 et 50" }, 400);
    sets.push("daily_target = ?");
    binds.push(n);
  }
  if (body.order !== undefined) {
    const n = Number(body.order);
    if (!Number.isInteger(n) || n < 1 || n > 99) return json({ ok: false, error: "Ordre entre 1 et 99" }, 400);
    sets.push("display_order = ?");
    binds.push(n);
  }
  if (body.active !== undefined) {
    sets.push("is_active = ?");
    binds.push(body.active ? 1 : 0);
  }
  if (body.extraKeywords !== undefined) {
    if (!Array.isArray(body.extraKeywords)) return json({ ok: false, error: "extraKeywords : liste attendue" }, 400);
    const kws = [...new Set(body.extraKeywords.map((k) => normalizeText(String(k))).filter((k) => k.length >= 2 && k.length <= 60))].slice(0, 80);
    sets.push("extra_keywords = ?");
    binds.push(JSON.stringify(kws));
  }
  if (body.subcategories !== undefined) {
    if (body.subcategories === null) {
      sets.push("subcategories_json = NULL");
    } else {
      if (!Array.isArray(body.subcategories)) return json({ ok: false, error: "subcategories : liste attendue" }, 400);
      const subs = body.subcategories
        .filter(isSub)
        .slice(0, 20)
        .map((s) => ({
          id: normalizeText(s.id).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          label: String(s.label).slice(0, 40),
          keywords: s.keywords.map((k) => normalizeText(String(k))).filter(Boolean).slice(0, 40),
        }))
        .filter((s) => s.id);
      sets.push("subcategories_json = ?");
      binds.push(JSON.stringify(subs));
    }
  }
  if (!sets.length) return json({ ok: false, error: "Aucun champ modifiable fourni" }, 400);
  await ctx.env.DB.prepare(
    `INSERT INTO categories (id, slug, label, description, display_order, daily_target, color, icon) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO NOTHING`,
  ).bind(def.id, def.slug, def.label, def.description, def.order, def.dailyTarget, def.color, def.icon).run();
  await ctx.env.DB.prepare(`UPDATE categories SET ${sets.join(", ")}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(...binds, def.id).run();
  invalidateCategories();
  const list = await loadCategories(ctx.env.DB, true);
  return json({ ok: true, category: publicPayload(list.filter((c) => c.id === def.id)).categories[0] });
}

/** GET /admin/categories/review — articles à faible confiance (validation humaine). */
export async function adminCategoryReviewHandler(ctx: Ctx) {
  if (!isAdmin(ctx)) return json({ ok: false, error: "Unauthorized" }, 401);
  const rows = (await ctx.env.DB.prepare(
    `SELECT id, title, category, subcategory, category_confidence, category_reason, status, created_at
       FROM article_drafts WHERE category_review = 1 AND status <> 'published' ORDER BY created_at DESC LIMIT 100`,
  ).all()).results ?? [];
  return json({ ok: true, items: rows });
}

/** POST /admin/categories/review/:id — validation humaine d'une classification. */
export async function adminCategoryDecideHandler(ctx: Ctx) {
  if (!isAdmin(ctx)) return json({ ok: false, error: "Unauthorized" }, 401);
  const body = (await ctx.request.json().catch(() => null)) as { category?: string; subcategory?: string | null } | null;
  const category = resolveCategory(body?.category ?? "");
  if (!category) return json({ ok: false, error: "Catégorie inconnue du registre" }, 400);
  const sub = body?.subcategory && getCategory(category)!.subcategories.some((s) => s.id === body.subcategory) ? body.subcategory : null;
  const res = await ctx.env.DB.prepare(
    "UPDATE article_drafts SET category = ?, subcategory = ?, category_review = 0, category_confidence = 1, category_reason = 'Validé par un administrateur', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
  ).bind(category, sub, Number(ctx.params.id)).run();
  return json({ ok: Boolean(res.meta.changes), category, subcategory: sub });
}
