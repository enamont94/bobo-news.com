type Env = {
  DB: D1Database;
  NEWS_QUEUE: Queue;
  ADMIN_SECRET?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
};

type RouteContext = {
  request: Request;
  env: Env;
  url: URL;
  params: Record<string, string>;
};

type Handler = (context: RouteContext) => Response | Promise<Response>;

type Route = {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
};

const allowedCategories = ["France", "International", "Tech", "Sport", "Politique", "Science", "Culture"] as const;
const protectedPaths = new Set([
  "/ingest",
  "/cluster",
  "/draft",
  "/publish",
  "/queue-ingest",
  "/queue-cluster",
  "/queue-draft",
  "/sources/seed",
]);

const routes: Route[] = [
  route("GET", "/health", health),
  route("GET", "/db-test", dbTest),
  route("POST", "/queue-test", queueTest),
  route("GET", "/sources/schema", sourcesSchema),
  route("POST", "/sources/seed", sourcesSeed),
  route("GET", "/sources", listSources),
  route("GET", "/raw-items/schema", rawItemsSchema),
  route("POST", "/ingest", ingest),
  route("GET", "/raw-items", listRawItems),
  route("POST", "/queue-ingest", queueIngest),
  route("GET", "/ingest/status", ingestStatus),
  route("GET", "/clusters/schema", clustersSchema),
  route("GET", "/cluster-items/schema", clusterItemsSchema),
  route("GET", "/article-drafts/schema", articleDraftsSchema),
  route("POST", "/cluster", cluster),
  route("GET", "/clusters", listClusters),
  route("GET", "/clusters/:id", getCluster),
  route("GET", "/cluster/status", clusterStatus),
  route("POST", "/queue-cluster", queueCluster),
  route("POST", "/draft", draft),
  route("GET", "/drafts", listDrafts),
  route("GET", "/drafts/:id", getDraft),
  route("GET", "/draft/status", draftStatus),
  route("POST", "/queue-draft", queueDraft),
  route("POST", "/publish", publish),
  route("GET", "/articles", listPublishedArticles),
  route("GET", "/articles/:slug", getPublishedArticleBySlug),
  route("GET", "/publish/status", publishStatus),
];

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return withCors(new Response(null, { status: 204 }));
    }

    const url = new URL(request.url);

    if (isProtectedPath(url.pathname) && !requireAdmin(request, env)) {
      return json({ ok: false, error: "Unauthorized" }, 401);
    }

    const matched = matchRoute(request.method, url.pathname);

    if (!matched) {
      return json({ error: "Not found", path: url.pathname }, 404);
    }

    try {
      return withCors(await matched.route.handler({ request, env, url, params: matched.params }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected Worker error";
      return json({ error: message }, 500);
    }
  },

  async queue(batch: MessageBatch, env: Env): Promise<void> {
    for (const message of batch.messages) {
      await recordQueueEvent(env, message.body);
      message.ack();
    }
  },

  scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): void {
    ctx.waitUntil(runScheduledAutomation(env, event.cron));
  },
};

function isProtectedPath(pathname: string) {
  return protectedPaths.has(pathname.replace(/\/$/, ""));
}

function requireAdmin(request: Request, env: Env) {
  const auth = request.headers.get("Authorization");
  return Boolean(env.ADMIN_SECRET && auth === `Bearer ${env.ADMIN_SECRET}`);
}

function health() {
  return json({ ok: true, service: "bobonews-automation" });
}

async function runScheduledAutomation(env: Env, cron: string) {
  console.log("[scheduled] start", { cron });

  try {
    console.log("[scheduled] start ingestion");
    await runIngest(env, "cron");
    console.log("[scheduled] finish ingestion");

    console.log("[scheduled] start clustering");
    await runCluster(env, "cron");
    console.log("[scheduled] finish clustering");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected scheduled automation error";
    console.error("[scheduled] error", { message });
    throw error;
  }
}

async function runIngest(env: Env, source: "cron" | "http", payload?: Record<string, unknown>) {
  await env.NEWS_QUEUE.send({
    type: "ingest_rss",
    source,
    payload,
    created_at: new Date().toISOString(),
  });
}

async function runCluster(env: Env, source: "cron" | "http", payload?: Record<string, unknown>) {
  await env.NEWS_QUEUE.send({
    type: "cluster_raw_items",
    source,
    payload,
    created_at: new Date().toISOString(),
  });
}

async function dbTest({ env }: RouteContext) {
  const result = await env.DB.prepare("SELECT 1 AS ok").first();
  return json({ ok: true, db: result });
}

async function queueTest({ env }: RouteContext) {
  await env.NEWS_QUEUE.send({ type: "queue-test", created_at: new Date().toISOString() });
  return json({ ok: true, queued: true });
}

async function sourcesSchema({ env }: RouteContext) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL UNIQUE,
      category TEXT,
      active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  return json({ ok: true, table: "sources" });
}

async function sourcesSeed({ env }: RouteContext) {
  const sources = [
    ["France 24 - France", "https://www.france24.com/fr/france/rss", "France"],
    ["France 24 - Monde", "https://www.france24.com/fr/monde/rss", "International"],
    ["France 24 - Sports", "https://www.france24.com/fr/sports/rss", "Sport"],
  ];

  const statements = sources.map((source) =>
    env.DB.prepare("INSERT OR IGNORE INTO sources (name, url, category, active) VALUES (?, ?, ?, 1)").bind(...source),
  );

  await env.DB.batch(statements);
  return json({ ok: true, seeded: sources.length });
}

async function listSources({ env }: RouteContext) {
  return d1List(env, "SELECT * FROM sources ORDER BY id DESC");
}

async function rawItemsSchema({ env }: RouteContext) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS raw_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id INTEGER,
      title TEXT NOT NULL,
      url TEXT NOT NULL UNIQUE,
      excerpt TEXT,
      category TEXT,
      published_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  return json({ ok: true, table: "raw_items" });
}

async function ingest({ request, env }: RouteContext) {
  const body = await readJson<Record<string, unknown>>(request);
  await runIngest(env, "http", body);
  return json({ ok: true, queued: true, note: "RSS ingestion is queued; full ingestion logic lives in automation pipeline." });
}

async function listRawItems({ env, url }: RouteContext) {
  const limit = limitFromUrl(url);
  const result = await env.DB.prepare("SELECT * FROM raw_items ORDER BY created_at DESC LIMIT ?").bind(limit).all();
  return json(result.results ?? []);
}

async function queueIngest({ env }: RouteContext) {
  await runIngest(env, "http");
  return json({ ok: true, queued: true });
}

async function ingestStatus({ env }: RouteContext) {
  const rawItems = await countRows(env, "raw_items");
  return json({ ok: true, raw_items: rawItems });
}

async function clustersSchema({ env }: RouteContext) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS clusters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT,
      status TEXT DEFAULT 'open',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  return json({ ok: true, table: "clusters" });
}

async function clusterItemsSchema({ env }: RouteContext) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS cluster_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cluster_id INTEGER NOT NULL,
      raw_item_id INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  return json({ ok: true, table: "cluster_items" });
}

async function articleDraftsSchema({ env }: RouteContext) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS article_drafts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      excerpt TEXT,
      content TEXT,
      tags TEXT,
      category TEXT,
      quality_score INTEGER,
      status TEXT DEFAULT 'draft',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT,
      published_at TEXT
    )
  `).run();

  return json({ ok: true, table: "article_drafts" });
}

async function cluster({ request, env }: RouteContext) {
  const body = await readJson<Record<string, unknown>>(request);
  await runCluster(env, "http", body);
  return json({ ok: true, queued: true });
}

async function listClusters({ env, url }: RouteContext) {
  const limit = limitFromUrl(url);
  const result = await env.DB.prepare("SELECT * FROM clusters ORDER BY created_at DESC LIMIT ?").bind(limit).all();
  return json(result.results ?? []);
}

async function getCluster({ env, params }: RouteContext) {
  const clusterId = Number(params.id);
  const clusterRow = await env.DB.prepare("SELECT * FROM clusters WHERE id = ?").bind(clusterId).first();

  if (!clusterRow) {
    return json({ error: "Cluster not found" }, 404);
  }

  const items = await env.DB.prepare(`
    SELECT raw_items.*
    FROM cluster_items
    JOIN raw_items ON raw_items.id = cluster_items.raw_item_id
    WHERE cluster_items.cluster_id = ?
    ORDER BY raw_items.created_at DESC
  `).bind(clusterId).all();

  return json({ ...clusterRow, items: items.results ?? [] });
}

async function clusterStatus({ env }: RouteContext) {
  return json({ ok: true, clusters: await countRows(env, "clusters") });
}

async function queueCluster({ env }: RouteContext) {
  await runCluster(env, "http");
  return json({ ok: true, queued: true });
}

async function draft({ request, env }: RouteContext) {
  const body = await readJson<Record<string, unknown>>(request);
  await env.NEWS_QUEUE.send({ type: "draft", payload: body, created_at: new Date().toISOString() });
  return json({ ok: true, queued: true, note: "Draft generation requires OPENROUTER_API_KEY in Cloudflare secrets." });
}

async function listDrafts({ env, url }: RouteContext) {
  const limit = limitFromUrl(url);
  const result = await env.DB.prepare("SELECT * FROM article_drafts ORDER BY created_at DESC LIMIT ?").bind(limit).all();
  return json(result.results ?? []);
}

async function getDraft({ env, params }: RouteContext) {
  const draftId = Number(params.id);
  const result = await env.DB.prepare("SELECT * FROM article_drafts WHERE id = ?").bind(draftId).first();

  if (!result) {
    return json({ error: "Draft not found" }, 404);
  }

  return json(result);
}

async function draftStatus({ env }: RouteContext) {
  return json({ ok: true, drafts: await countRows(env, "article_drafts") });
}

async function queueDraft({ env }: RouteContext) {
  await env.NEWS_QUEUE.send({ type: "draft", created_at: new Date().toISOString() });
  return json({ ok: true, queued: true });
}

async function publish({ request, env }: RouteContext) {
  const body = await readJson<{ id?: number; slug?: string }>(request);

  if (!body.id && !body.slug) {
    return json({ error: "Missing id or slug" }, 400);
  }

  const result = body.id
    ? await env.DB.prepare("UPDATE article_drafts SET status = 'published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(body.id).run()
    : await env.DB.prepare("UPDATE article_drafts SET status = 'published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE slug = ?").bind(body.slug).run();

  return json({ ok: true, changed: result.meta.changes });
}

async function listPublishedArticles({ env, url }: RouteContext) {
  const category = url.searchParams.get("category");
  const limit = limitFromUrl(url, 50);
  const params: Array<string | number> = [];

  let query = `
    SELECT id, title, slug, excerpt, tags, category, quality_score, created_at, published_at
    FROM article_drafts
    WHERE status = 'published'
  `;

  if (category) {
    if (!isAllowedCategory(category)) {
      return json([]);
    }

    query += " AND category = ?";
    params.push(category);
  }

  query += " ORDER BY published_at DESC LIMIT ?";
  params.push(limit);

  const result = await env.DB.prepare(query).bind(...params).all();
  return json(result.results ?? []);
}

async function getPublishedArticleBySlug({ env, params }: RouteContext) {
  const article = await env.DB.prepare(`
    SELECT id, title, slug, excerpt, content, tags, category, quality_score, created_at, published_at
    FROM article_drafts
    WHERE status = 'published' AND slug = ?
  `).bind(params.slug).first();

  if (!article) {
    return json({ error: "Article not found" }, 404);
  }

  const sources = await getArticleSources(env, Number(article.id));
  return json({ ...article, sources });
}

async function publishStatus({ env }: RouteContext) {
  const published = await env.DB.prepare("SELECT COUNT(*) AS count FROM article_drafts WHERE status = 'published'").first<{ count: number }>();
  return json({ ok: true, published: published?.count ?? 0 });
}

async function getArticleSources(env: Env, articleId: number) {
  try {
    const result = await env.DB.prepare(`
      SELECT raw_items.title, raw_items.url, raw_items.published_at, sources.name AS source_name
      FROM cluster_items
      JOIN raw_items ON raw_items.id = cluster_items.raw_item_id
      LEFT JOIN sources ON sources.id = raw_items.source_id
      JOIN clusters ON clusters.id = cluster_items.cluster_id
      JOIN article_drafts ON article_drafts.id = ?
      WHERE clusters.id = article_drafts.cluster_id
      ORDER BY raw_items.published_at DESC
    `).bind(articleId).all();

    return result.results ?? [];
  } catch {
    return [];
  }
}

async function recordQueueEvent(env: Env, body: unknown) {
  try {
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS worker_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT,
        payload TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `).run();

    const type = typeof body === "object" && body && "type" in body ? String((body as { type: unknown }).type) : "unknown";
    await env.DB.prepare("INSERT INTO worker_events (type, payload) VALUES (?, ?)").bind(type, JSON.stringify(body)).run();
  } catch {
    // Queue consumers should not poison the batch because event logging failed.
  }
}

async function countRows(env: Env, table: string) {
  const result = await env.DB.prepare(`SELECT COUNT(*) AS count FROM ${table}`).first<{ count: number }>();
  return result?.count ?? 0;
}

async function d1List(env: Env, query: string) {
  const result = await env.DB.prepare(query).all();
  return json(result.results ?? []);
}

function route(method: string, path: string, handler: Handler): Route {
  const keys: string[] = [];
  const pattern = new RegExp(`^${path.replace(/:([^/]+)/g, (_, key: string) => {
    keys.push(key);
    return "([^/]+)";
  })}/?$`);

  return { method, pattern, keys, handler };
}

function matchRoute(method: string, pathname: string) {
  for (const routeItem of routes) {
    if (routeItem.method !== method) {
      continue;
    }

    const match = routeItem.pattern.exec(pathname);

    if (!match) {
      continue;
    }

    const params = Object.fromEntries(routeItem.keys.map((key, index) => [key, decodeURIComponent(match[index + 1])]));
    return { route: routeItem, params };
  }

  return undefined;
}

async function readJson<T>(request: Request): Promise<T> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return {} as T;
  }

  return request.json() as Promise<T>;
}

function isAllowedCategory(category: string): category is (typeof allowedCategories)[number] {
  return allowedCategories.includes(category as (typeof allowedCategories)[number]);
}

function limitFromUrl(url: URL, fallback = 100) {
  const rawLimit = Number(url.searchParams.get("limit") ?? fallback);
  return Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : fallback, 1), 100);
}

function json(data: unknown, status = 200) {
  return withCors(
    Response.json(data, {
      status,
      headers: {
        "cache-control": "no-store",
      },
    }),
  );
}

function withCors(response: Response) {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", "*");
  headers.set("access-control-allow-methods", "GET, POST, PATCH, DELETE, OPTIONS");
  headers.set("access-control-allow-headers", "content-type, authorization");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
