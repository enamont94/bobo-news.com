import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { BRAND_CATEGORY_BADGES, BRAND_LOGO_BADGE } from "./brand-assets.generated";
import { BRAND_LAYOUT, brandCategorySlug } from "./brand-layout";

/**
 * Visuel éditorial neutre, utilisé seulement quand aucune photo aux droits
 * vérifiés n'a été trouvée. C'est une création typographique de Bobo News
 * (couleurs de la marque, rubrique, titre) : elle ne représente aucune scène,
 * personne ou événement, donc n'invente aucune photographie. Libre de droits
 * puisqu'elle est produite par le site.
 */

export const EDITORIAL_VISUAL_PROVIDER = "bobo-editorial";
export const EDITORIAL_VISUAL_KIND = "editorial";
export const EDITORIAL_VISUAL_CREDIT = "Visuel éditorial Bobo News (illustration typographique, aucune photographie)";
const WIDTH = 1200;
const HEIGHT = 675;

export function escapeXml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

/** Coupe le titre en lignes d'au plus `max` caractères (au plus 4 lignes). */
export function wrapTitle(title: string, max = 30, maxLines = 4): string[] {
  const words = title.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[.,;:!?]?$/, "")}…`;
    return kept;
  }
  return lines;
}

/**
 * Visuel typographique portant la signature graphique Bobo News : logo
 * « Bobo-News.com » en haut à gauche, rubrique en haut à droite (mêmes
 * pastilles, mêmes marges que sur les photographies).
 */
export function buildEditorialSvg(input: { title: string; category?: string | null }): string {
  const slug = brandCategorySlug(input.category);
  const badge = BRAND_CATEGORY_BADGES[slug];
  const label = brandCategoryLabel(slug);
  const lines = wrapTitle(input.title || "Bobo News");
  const size = lines.length > 3 ? 58 : 66;
  const startY = 360 - ((lines.length - 1) * size * 1.08) / 2;
  const text = lines.map((line, index) => `<tspan x="80" y="${Math.round(startY + index * size * 1.08)}">${escapeXml(line)}</tspan>`).join("");
  const logo = BRAND_LOGO_BADGE;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeXml(`Bobo-News.com · ${label} : ${input.title}`)}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b2f8a"/><stop offset="1" stop-color="#1d4ed8"/></linearGradient>
<radialGradient id="h" cx=".85" cy=".1" r=".7"><stop offset="0" stop-color="#60a5fa" stop-opacity=".45"/><stop offset="1" stop-color="#60a5fa" stop-opacity="0"/></radialGradient></defs>
<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#g)"/><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#h)"/>
<image x="${BRAND_LAYOUT.logoLeft}" y="${BRAND_LAYOUT.logoTop}" width="${logo.width}" height="${logo.height}" href="data:image/png;base64,${logo.png}" xlink:href="data:image/png;base64,${logo.png}"/>
<image x="${WIDTH - BRAND_LAYOUT.categoryRight - badge.width}" y="${BRAND_LAYOUT.categoryTop}" width="${badge.width}" height="${badge.height}" href="data:image/png;base64,${badge.png}" xlink:href="data:image/png;base64,${badge.png}"/>
<text font-family="Inter, Arial, sans-serif" font-size="${size}" font-weight="800" letter-spacing="-1.5" fill="#ffffff">${text}</text>
<text x="1120" y="625" text-anchor="end" font-family="Inter, Arial, sans-serif" font-size="18" fill="#dbeafe" fill-opacity=".8">Illustration éditoriale</text>
</svg>`;
}

function brandCategoryLabel(slug: string) {
  return ({ france: "France", international: "International", politique: "Politique", tech: "Tech", sport: "Sport", science: "Science", culture: "Culture", economie: "Économie", societe: "Société", sante: "Santé", environnement: "Environnement" } as Record<string, string>)[slug] ?? "Actualité";
}

async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Crée le visuel, le range dans la médiathèque (R2 + media_assets) et
 * l'associe à l'article. Retourne l'URL publique.
 */
export async function assignEditorialVisual(env: { DB: D1Database; MEDIA_BUCKET?: R2Bucket; MEDIA_PUBLIC_URL?: string }, table: "articles" | "article_drafts", articleId: string | number, article: { title: string; category?: string | null }, options: { touchUpdatedAt?: boolean } = {}) {
  if (!env.MEDIA_BUCKET || !env.MEDIA_PUBLIC_URL) throw new Error("MEDIA_STORAGE_NOT_CONFIGURED");
  const svg = buildEditorialSvg(article);
  const hash = await sha256Hex(svg);
  const key = `articles/${articleId}/editorial-${hash.slice(0, 16)}.svg`;
  await env.MEDIA_BUCKET.put(key, svg, { httpMetadata: { contentType: "image/svg+xml", cacheControl: "public, max-age=31536000, immutable" }, customMetadata: { provider: EDITORIAL_VISUAL_PROVIDER, rightsStatus: "authorized" } });
  const publicUrl = `${env.MEDIA_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
  const existing = await env.DB.prepare("SELECT id FROM media_assets WHERE sha256_hash = ?").bind(hash).first<{ id: string }>();
  const mediaId = existing?.id ?? `media_${crypto.randomUUID()}`;
  const bytes = new TextEncoder().encode(svg).byteLength;
  if (!existing) await env.DB.prepare(`INSERT INTO media_assets (id, original_source_url, original_source_domain, original_provider, original_result_id, storage_provider, storage_key_article, public_url_article, mime_type, extension, width, height, aspect_ratio, size_bytes, sha256_hash, title, alt_text, credit, copyright_notice, search_query, normalized_search_query, category, rights_status, validation_status)
    VALUES (?, ?, 'bobo-news.com', ?, 'generated', 'r2', ?, ?, 'image/svg+xml', 'svg', ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, 'authorized', 'validated')`)
    .bind(mediaId, publicUrl, EDITORIAL_VISUAL_PROVIDER, key, publicUrl, WIDTH, HEIGHT, WIDTH / HEIGHT, bytes, hash, article.title, `Illustration éditoriale : ${article.title}`, EDITORIAL_VISUAL_CREDIT, "Création Bobo News — usage libre sur bobo-news.com", article.category ?? null).run();
  await env.DB.prepare(`UPDATE ${table} SET image_url = ?, featured_image_url = ?, featured_image_media_id = ?, image_alt = ?, image_credit = ?, image_source = 'Bobo News',
      image_kind = '${EDITORIAL_VISUAL_KIND}', image_strategy = 'v4', image_status = 'ready', image_search_status = 'ready'${options.touchUpdatedAt === false ? "" : ", updated_at = CURRENT_TIMESTAMP"} WHERE id = ?`)
    .bind(publicUrl, publicUrl, mediaId, `Illustration éditoriale : ${article.title}`, EDITORIAL_VISUAL_CREDIT, articleId).run();
  return { mediaId, publicUrl };
}
