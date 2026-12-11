import type { D1Database } from "@cloudflare/workers-types";

export async function hasPublicationPhoto(db: D1Database, table: "articles" | "article_drafts", id: string | number): Promise<boolean> {
  const row = await db.prepare(`SELECT 1 AS approved FROM ${table} a JOIN media_assets m ON m.id = a.featured_image_media_id
    WHERE a.id = ? AND a.image_strategy = 'v4' AND m.rights_status = 'authorized'
    AND m.validation_status = 'validated' AND m.status = 'active' AND m.width >= 1200 AND m.height >= 675
    AND m.copyright_notice IS NOT NULL AND TRIM(m.copyright_notice) != ''
    AND (a.image_url = m.public_url_article OR EXISTS (SELECT 1 FROM photo_branding b WHERE b.article_id = a.id AND b.branded_url = a.image_url AND b.state = 'done'))
    LIMIT 1`).bind(id).first();
  return Boolean(row);
}
