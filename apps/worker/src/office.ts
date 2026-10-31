/**
 * Bureau des agents (/admin/office) : état réel des 4 agents de la chaîne
 * automatique, lu dans les tables existantes (aucune écriture).
 * actif = action dans les 2 dernières heures ; erreur = dernier passage en échec.
 */

type OfficeEnv = { DB: D1Database; ADMIN_SECRET?: string };
type Context = { request: Request; env: OfficeEnv; url: URL; params: Record<string, string> };

export type AgentStatus = "actif" | "attente" | "erreur";
export type OfficeAgent = { id: "veille" | "redaction" | "social" | "publication"; status: AgentStatus; lastAction: string; lastActionAt: string | null; metric: string; error: string | null };

const ACTIVE_WINDOW_MS = 2 * 60 * 60 * 1000;
const SOCIAL_HOSTS = ["facebook", "instagram", "tiktok", "linkedin", "t.co", "twitter", "x.com", "whatsapp", "youtube", "snapchat", "pinterest", "lnkd"];

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

/** Dates D1 (« YYYY-MM-DD HH:MM:SS », UTC) ou ISO → ISO. */
export function toIso(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(/T/.test(value) ? value : `${value.replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function statusFrom(lastAt: string | null, failed: boolean, now = Date.now()): AgentStatus {
  if (failed) return "erreur";
  return lastAt && now - new Date(lastAt).getTime() < ACTIVE_WINDOW_MS ? "actif" : "attente";
}

async function safe<T>(query: () => Promise<T | null>): Promise<T | null> {
  try {
    return await query();
  } catch {
    return null; // table absente sur une base neuve
  }
}

type Run = { status: string | null; started_at: string | null; completed_at: string | null; error_message: string | null };

export async function officeHandler(context: Context) {
  const secret = context.env.ADMIN_SECRET;
  if (!secret || context.request.headers.get("Authorization") !== `Bearer ${secret}`) return json({ ok: false, error: "Unauthorized" }, 401);
  const db = context.env.DB;
  const like = SOCIAL_HOSTS.map(() => "LOWER(COALESCE(utm_source, referrer_domain, '')) LIKE ?").join(" OR ");
  const likeArgs = SOCIAL_HOSTS.map((host) => `%${host}%`);

  const [collectRun, writeRun, rawLast, rawDay, draftLast, draftDay, rejected, pubLast, pubDay, socialLast, socialDay] = await Promise.all([
    safe(() => db.prepare("SELECT status, started_at, completed_at, error_message FROM automation_runs WHERE cron = '5 * * * *' ORDER BY started_at DESC LIMIT 1").first<Run>()),
    safe(() => db.prepare("SELECT status, started_at, completed_at, error_message FROM automation_runs WHERE cron = '35 * * * *' ORDER BY started_at DESC LIMIT 1").first<Run>()),
    safe(() => db.prepare("SELECT title, created_at FROM raw_items ORDER BY created_at DESC LIMIT 1").first<{ title: string; created_at: string }>()),
    safe(() => db.prepare("SELECT COUNT(*) AS n FROM raw_items WHERE created_at >= datetime('now', '-1 day')").first<{ n: number }>()),
    safe(() => db.prepare("SELECT title, created_at FROM article_drafts ORDER BY created_at DESC LIMIT 1").first<{ title: string; created_at: string }>()),
    safe(() => db.prepare("SELECT COUNT(*) AS n FROM article_drafts WHERE created_at >= datetime('now', '-1 day')").first<{ n: number }>()),
    safe(() => db.prepare("SELECT COUNT(*) AS n FROM article_drafts WHERE review_status = 'rejected' AND created_at >= datetime('now', '-1 day')").first<{ n: number }>()),
    safe(() => db.prepare(`SELECT title, published_at FROM (
      SELECT title, published_at FROM article_drafts WHERE status = 'published' AND published_at IS NOT NULL
      UNION ALL SELECT title, published_at FROM articles WHERE status = 'published' AND published_at IS NOT NULL
    ) ORDER BY published_at DESC LIMIT 1`).first<{ title: string; published_at: string }>()),
    safe(() => db.prepare(`SELECT COUNT(*) AS n FROM (
      SELECT id FROM article_drafts WHERE status = 'published' AND published_at >= datetime('now', '-1 day')
      UNION ALL SELECT id FROM articles WHERE status = 'published' AND published_at >= datetime('now', '-1 day')
    )`).first<{ n: number }>()),
    safe(() => db.prepare(`SELECT COALESCE(utm_source, referrer_domain) AS source, created_at FROM traffic_events WHERE event_type = 'page_view' AND (${like}) ORDER BY created_at DESC LIMIT 1`).bind(...likeArgs).first<{ source: string; created_at: string }>()),
    safe(() => db.prepare(`SELECT COUNT(*) AS n FROM traffic_events WHERE event_type = 'page_view' AND created_at >= datetime('now', '-1 day') AND (${like})`).bind(...likeArgs).first<{ n: number }>()),
  ]);

  const failed = (run: Run | null) => Boolean(run && (run.status === "failed" || run.status === "error"));
  const veilleAt = toIso(rawLast?.created_at);
  const redactionAt = toIso(draftLast?.created_at);
  const publicationAt = toIso(pubLast?.published_at);
  const socialAt = toIso(socialLast?.created_at);

  const agents: OfficeAgent[] = [
    {
      id: "veille",
      status: statusFrom(veilleAt, failed(collectRun)),
      lastAction: rawLast ? `Sujet repéré : « ${rawLast.title} »` : "Aucun sujet collecté pour l’instant",
      lastActionAt: veilleAt,
      metric: `${rawDay?.n ?? 0} sujet(s) collecté(s) en 24 h`,
      error: failed(collectRun) ? collectRun?.error_message ?? "Dernière collecte en échec" : null,
    },
    {
      id: "redaction",
      status: statusFrom(redactionAt, failed(writeRun)),
      lastAction: draftLast ? `Brouillon rédigé : « ${draftLast.title} »` : "Aucun brouillon pour l’instant",
      lastActionAt: redactionAt,
      metric: `${draftDay?.n ?? 0} brouillon(s) en 24 h · ${rejected?.n ?? 0} refusé(s) en relecture`,
      error: failed(writeRun) ? writeRun?.error_message ?? "Dernier créneau de rédaction en échec" : null,
    },
    {
      id: "social",
      status: statusFrom(socialAt, false),
      lastAction: socialLast ? `Visite venue de ${socialLast.source}` : "Aucune visite venue des réseaux pour l’instant",
      lastActionAt: socialAt,
      metric: `${socialDay?.n ?? 0} visite(s) depuis les réseaux en 24 h`,
      error: null,
    },
    {
      id: "publication",
      status: statusFrom(publicationAt, failed(writeRun)),
      lastAction: pubLast ? `Article publié : « ${pubLast.title} »` : "Aucun article publié pour l’instant",
      lastActionAt: publicationAt,
      metric: `${pubDay?.n ?? 0} article(s) publié(s) en 24 h`,
      error: failed(writeRun) ? writeRun?.error_message ?? "Dernier créneau de publication en échec" : null,
    },
  ];
  return json({ ok: true, generatedAt: new Date().toISOString(), agents });
}
