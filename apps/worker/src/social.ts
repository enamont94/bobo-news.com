/**
 * Comptes officiels de Bobo News sur les réseaux sociaux (table D1 `social_accounts`).
 *
 * L'administration du site (/admin/reseaux) ne gère que les adresses des comptes,
 * affichées sur le site (pied de page, menu, articles), sans redéploiement.
 *
 * La publication et les statistiques (KPI) sont confiées à un seul outil, le Studio
 * Bobo News (dépôt gestion.bobo-news.com), relié directement aux API officielles :
 * un seul jeu de connexions, aucun appel en double vers les réseaux.
 */

export type SocialPlatform =
  | "facebook"
  | "instagram"
  | "threads"
  | "x"
  | "linkedin"
  | "tiktok"
  | "youtube"
  | "bluesky"
  | "telegram"
  | "whatsapp";

export type SocialEnv = { DB: D1Database; ADMIN_SECRET?: string };

type Context = { request: Request; env: SocialEnv; url: URL; params: Record<string, string> };

export const PLATFORMS: Record<SocialPlatform, { label: string; hosts: RegExp; example: string }> = {
  facebook: { label: "Facebook", hosts: /(^|\.)(facebook\.com|fb\.com)$/, example: "https://www.facebook.com/bobonews" },
  instagram: { label: "Instagram", hosts: /(^|\.)instagram\.com$/, example: "https://www.instagram.com/bobonews" },
  threads: { label: "Threads", hosts: /(^|\.)threads\.(net|com)$/, example: "https://www.threads.net/@bobonews" },
  x: { label: "X", hosts: /(^|\.)(x\.com|twitter\.com)$/, example: "https://x.com/bobonews" },
  linkedin: { label: "LinkedIn", hosts: /(^|\.)linkedin\.com$/, example: "https://www.linkedin.com/company/bobonews" },
  tiktok: { label: "TikTok", hosts: /(^|\.)tiktok\.com$/, example: "https://www.tiktok.com/@bobonews" },
  youtube: { label: "YouTube", hosts: /(^|\.)youtube\.com$/, example: "https://www.youtube.com/@bobonews" },
  bluesky: { label: "Bluesky", hosts: /(^|\.)bsky\.app$/, example: "https://bsky.app/profile/bobonews.bsky.social" },
  telegram: { label: "Telegram", hosts: /(^|\.)(t\.me|telegram\.me)$/, example: "https://t.me/bobonews" },
  whatsapp: { label: "WhatsApp", hosts: /(^|\.)(whatsapp\.com|wa\.me)$/, example: "https://whatsapp.com/channel/…" },
};

export const PLATFORM_IDS = Object.keys(PLATFORMS) as SocialPlatform[];

type AccountRow = { platform: SocialPlatform; url: string | null; enabled: number; updated_at: string };

const schemaReady = new WeakMap<D1Database, Promise<void>>();

export function ensureSocialSchema(env: Pick<SocialEnv, "DB">) {
  const existing = schemaReady.get(env.DB);
  if (existing) return existing;
  const promise = (async () => {
    // Colonnes héritées (statistiques, publication) conservées pour les bases déjà créées.
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS social_accounts (
        platform TEXT PRIMARY KEY,
        url TEXT,
        enabled INTEGER NOT NULL DEFAULT 1,
        auto_publish INTEGER NOT NULL DEFAULT 0,
        auto_publish_since TEXT,
        profile_name TEXT,
        followers INTEGER,
        posts_count INTEGER,
        recent_posts TEXT,
        stats_error TEXT,
        stats_updated_at TEXT,
        updated_at TEXT NOT NULL
      )
    `).run();
  })().catch((error) => {
    schemaReady.delete(env.DB);
    throw error;
  });
  schemaReady.set(env.DB, promise);
  return promise;
}

export function isValidAccountUrl(platform: SocialPlatform, value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && PLATFORMS[platform].hosts.test(url.hostname.toLowerCase()) && url.pathname.length > 1;
  } catch {
    return false;
  }
}

async function readAccounts(env: SocialEnv) {
  await ensureSocialSchema(env);
  const rows = (await env.DB.prepare("SELECT platform, url, enabled, updated_at FROM social_accounts").all<AccountRow>()).results ?? [];
  return new Map(rows.map((row) => [row.platform, row]));
}

function presentAccount(platform: SocialPlatform, row: AccountRow | undefined) {
  return { platform, label: PLATFORMS[platform].label, url: row?.url ?? null, enabled: row ? row.enabled === 1 : true, example: PLATFORMS[platform].example, updatedAt: row?.updated_at ?? null };
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

function isAdmin(context: Context) {
  const secret = context.env.ADMIN_SECRET;
  return Boolean(secret && context.request.headers.get("Authorization") === `Bearer ${secret}`);
}

function isPlatform(value: unknown): value is SocialPlatform {
  return typeof value === "string" && value in PLATFORMS;
}

/** GET /social/accounts : comptes affichés sur le site (public). */
export async function publicSocialAccountsHandler(context: Context) {
  const accounts = await readAccounts(context.env);
  const list = PLATFORM_IDS.flatMap((platform) => {
    const row = accounts.get(platform);
    if (!row || row.enabled !== 1 || !isValidAccountUrl(platform, row.url)) return [];
    return [{ platform, label: PLATFORMS[platform].label, url: row.url }];
  });
  return Response.json({ accounts: list, configured: [...accounts.keys()] }, { headers: { "cache-control": "public, max-age=300" } });
}

/** GET /admin/social : adresses des comptes. */
export async function adminSocialHandler(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  const accounts = await readAccounts(context.env);
  return json({ ok: true, accounts: PLATFORM_IDS.map((platform) => presentAccount(platform, accounts.get(platform))) });
}

/** PUT /admin/social/accounts/:platform : adresse et affichage sur le site. */
export async function adminSaveSocialAccountHandler(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  const platform = context.params.platform;
  if (!isPlatform(platform)) return json({ ok: false, error: "Réseau inconnu." }, 404);
  const body = (await context.request.json().catch(() => null)) as { url?: unknown; enabled?: unknown } | null;
  if (!body || typeof body !== "object") return json({ ok: false, error: "Requête invalide." }, 400);
  await ensureSocialSchema(context.env);

  let url: string | null | undefined;
  if (body.url !== undefined) {
    const value = typeof body.url === "string" ? body.url.trim() : "";
    if (value && !isValidAccountUrl(platform, value)) {
      return json({ ok: false, error: `Adresse ${PLATFORMS[platform].label} invalide : collez l'adresse https complète du profil, par exemple ${PLATFORMS[platform].example}.` }, 400);
    }
    url = value || null;
  }
  const enabled = body.enabled === undefined ? undefined : body.enabled ? 1 : 0;
  const now = new Date().toISOString();
  await context.env.DB.prepare(`
    INSERT INTO social_accounts (platform, url, enabled, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(platform) DO UPDATE SET
      url = CASE WHEN ? = 1 THEN excluded.url ELSE social_accounts.url END,
      enabled = CASE WHEN ? = 1 THEN excluded.enabled ELSE social_accounts.enabled END,
      updated_at = excluded.updated_at
  `).bind(platform, url ?? null, enabled ?? 1, now, url !== undefined ? 1 : 0, enabled !== undefined ? 1 : 0).run();
  const row = (await readAccounts(context.env)).get(platform);
  return json({ ok: true, account: presentAccount(platform, row) });
}
