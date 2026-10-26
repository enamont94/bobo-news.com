/**
 * Réglages de partage d'un article saisis dans l'administration (titre SEO,
 * description SEO, image de partage). Indexés par slug : ils valent pour les
 * articles de la table `articles` comme pour ceux publiés depuis `article_drafts`.
 * Champ vide : le site génère la valeur à partir du contenu.
 */

type SeoEnv = { DB: D1Database; ADMIN_SECRET?: string; MEDIA_PUBLIC_URL?: string };
type Context = { request: Request; env: SeoEnv; url: URL; params: Record<string, string> };

type ArticleSeoRow = { slug: string; seo_title: string | null; seo_description: string | null; seo_image_url: string | null; updated_at: string };

let schemaPromise: Promise<void> | null = null;

function ensureSchema(env: SeoEnv) {
  schemaPromise ??= env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS article_seo (
      slug TEXT PRIMARY KEY,
      seo_title TEXT,
      seo_description TEXT,
      seo_image_url TEXT,
      updated_at TEXT NOT NULL
    )
  `).run().then(() => undefined).catch((error) => {
    schemaPromise = null;
    throw error;
  });
  return schemaPromise;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

function present(row: ArticleSeoRow | null) {
  return row ? { seoTitle: row.seo_title, seoDescription: row.seo_description, seoImageUrl: row.seo_image_url, updatedAt: row.updated_at } : { seoTitle: null, seoDescription: null, seoImageUrl: null, updatedAt: null };
}

function field(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
}

function imageUrl(value: unknown, env: SeoEnv): string | null | false {
  const text = field(value, 600);
  if (!text) return null;
  if (text.startsWith("/media/") && !text.includes("..")) {
    const base = env.MEDIA_PUBLIC_URL?.replace(/\/media\/?$/, "").replace(/\/$/, "");
    return base ? `${base}${text}` : text;
  }
  try {
    return new URL(text).protocol === "https:" ? text : false;
  } catch {
    return false;
  }
}

export async function getArticleSeo(context: Context) {
  await ensureSchema(context.env);
  const row = await context.env.DB.prepare("SELECT * FROM article_seo WHERE slug = ?").bind(context.params.slug).first<ArticleSeoRow>();
  return json({ ok: true, seo: present(row) });
}

export async function saveArticleSeo(context: Context) {
  const secret = context.env.ADMIN_SECRET;
  if (!secret || context.request.headers.get("Authorization") !== `Bearer ${secret}`) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureSchema(context.env);
  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: "Requête invalide." }, 400);
  }
  const image = imageUrl(body.seoImageUrl, context.env);
  if (image === false) return json({ ok: false, error: "Image de partage : adresse https invalide." }, 422);
  const row: ArticleSeoRow = {
    slug: context.params.slug,
    seo_title: field(body.seoTitle, 110),
    seo_description: field(body.seoDescription, 300),
    seo_image_url: image,
    updated_at: new Date().toISOString(),
  };
  if (!row.seo_title && !row.seo_description && !row.seo_image_url) {
    await context.env.DB.prepare("DELETE FROM article_seo WHERE slug = ?").bind(row.slug).run();
  } else {
    await context.env.DB.prepare(`
      INSERT INTO article_seo (slug, seo_title, seo_description, seo_image_url, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET seo_title = excluded.seo_title, seo_description = excluded.seo_description,
        seo_image_url = excluded.seo_image_url, updated_at = excluded.updated_at
    `).bind(row.slug, row.seo_title, row.seo_description, row.seo_image_url, row.updated_at).run();
  }
  return json({ ok: true, seo: present(row) });
}
