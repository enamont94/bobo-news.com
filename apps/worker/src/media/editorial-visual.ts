import { getCategory } from "@bobo/categories";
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
export const EDITORIAL_VISUAL_CREDIT = "Illustration éditoriale Bobo News (aucune photographie pertinente disponible)";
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

type Theme = { id: string; label: string; keywords: string[] };

const THEMES: Theme[] = [
  { id: "football", label: "Football", keywords: ["football", "foot", "ligue 1", "ligue des champions", "coupe du monde", "mondial", "euro 20", "attaquant", "gardien", "penalty", "les bleus", "psg", "fifa", "uefa"] },
  { id: "rugby", label: "Rugby", keywords: ["rugby", "top 14", "xv de france", "six nations"] },
  { id: "cyclisme", label: "Cyclisme", keywords: ["tour de france", "cyclisme", "cycliste", "peloton", "maillot jaune", "velo"] },
  { id: "tennis", label: "Tennis", keywords: ["tennis", "roland-garros", "roland garros", "wimbledon", "us open", "open d'australie"] },
  { id: "jeux", label: "Compétition", keywords: ["jeux olympiques", "olympique", "athletisme", "medaille", "championnat du monde", "ufc", "boxe", "natation", "formule 1", "f1"] },
  { id: "election", label: "Élections", keywords: ["election", "elections", "scrutin", "presidentielle", "legislatives", "municipales", "europeennes", "primaire", "sondage", "candidat", "candidature", "vote"] },
  { id: "justice", label: "Justice", keywords: ["justice", "tribunal", "proces", "juge", "cour d'appel", "cour de cassation", "condamne", "garde a vue", "mis en examen", "enquete judiciaire", "avocat", "plainte", "parquet"] },
  { id: "institutions", label: "Institutions", keywords: ["assemblee nationale", "senat", "depute", "deputes", "senateur", "gouvernement", "ministre", "premier ministre", "projet de loi", "proposition de loi", "parlement", "conseil constitutionnel", "elysee", "matignon"] },
  { id: "espace", label: "Espace", keywords: ["espace", "spatial", "nasa", "esa", "fusee", "satellite", "lune", "mars", "astronaute", "spacex"] },
  { id: "ia", label: "Intelligence artificielle", keywords: ["intelligence artificielle", " ia ", "chatgpt", "openai", "algorithme", "puce", "semi-conducteur", "nvidia", "data center"] },
  { id: "numerique", label: "Numérique", keywords: ["numerique", "smartphone", "logiciel", "application", "cyberattaque", "cybersecurite", "internet", "reseaux sociaux", "apple", "google", "microsoft", "meta", "esim"] },
  { id: "jeux-video", label: "Jeux vidéo", keywords: ["jeu video", "jeux video", "gaming", "xbox", "playstation", "nintendo", "minecraft", "console"] },
  { id: "sante", label: "Santé", keywords: ["sante", "hopital", "medecin", "maladie", "epidemie", "vaccin", "virus", "ebola", "cancer", "patients", "soins", "vitamine"] },
  { id: "climat", label: "Climat", keywords: ["climat", "climatique", "canicule", "chaleur", "secheresse", "rechauffement", "temperatures"] },
  { id: "intemperies", label: "Intempéries", keywords: ["inondation", "inondations", "tempete", "orage", "crue", "pluies", "cyclone", "ouragan"] },
  { id: "environnement", label: "Environnement", keywords: ["environnement", "biodiversite", "pollution", "foret", "recyclage", "energie renouvelable", "nucleaire", "eolien", "agriculture", "agriculteurs"] },
  { id: "economie", label: "Économie", keywords: ["economie", "economique", "bourse", "inflation", "croissance", "milliards", "chomage", "emploi", "entreprise", "budget", "dette", "impots", "salaires", "prix", "soldes", "commerce"] },
  { id: "cinema", label: "Cinéma et séries", keywords: ["cinema", "film", "serie", "festival de cannes", "realisateur", "realisatrice", "documentaire", "television", "audiences"] },
  { id: "musique", label: "Musique", keywords: ["musique", "chanteur", "chanteuse", "concert", "album", "chanson", "rappeur", "festival", "radio"] },
  { id: "livres", label: "Livres", keywords: ["livre", "roman", "ecrivain", "litterature", "prix goncourt", "bande dessinee"] },
  { id: "transports", label: "Transports", keywords: ["sncf", "train", "trains", "transport", "aerien", "avion", "aeroport", "greve", "autoroute", "voiture"] },
  { id: "education", label: "Éducation", keywords: ["ecole", "eleves", "enseignants", "professeurs", "universite", "etudiants", "baccalaureat", "bac ", "education"] },
  { id: "diplomatie", label: "International", keywords: ["diplomatie", "diplomatique", "sommet", "otan", "onu", "nations unies", "union europeenne", "frappes", "conflit", "guerre", "cessez-le-feu", "ambassade"] },
];

const CATEGORY_STYLE: Record<string, { from: string; to: string; accent: string }> = {
  france: { from: "#2b2f36", to: "#14161a", accent: "#ef4444" },
  international: { from: "#25303b", to: "#121820", accent: "#f59e0b" },
  politique: { from: "#5b1a2a", to: "#2a0a13", accent: "#fda4af" },
  technologie: { from: "#33175a", to: "#150a26", accent: "#c4b5fd" },
  divertissement: { from: "#831843", to: "#3b0a20", accent: "#f9a8d4" },
  "faits-divers": { from: "#4c0519", to: "#1f0209", accent: "#fda4af" },
  justice: { from: "#1e293b", to: "#0b1120", accent: "#cbd5e1" },
  lifestyle: { from: "#7c2d12", to: "#2a0f05", accent: "#fed7aa" },
  sport: { from: "#14532d", to: "#052e16", accent: "#86efac" },
  science: { from: "#134e4a", to: "#042f2e", accent: "#5eead4" },
  culture: { from: "#7c2d12", to: "#3b1206", accent: "#fdba74" },
  economie: { from: "#3f3f46", to: "#18181b", accent: "#facc15" },
  societe: { from: "#57534e", to: "#292524", accent: "#fcd34d" },
  sante: { from: "#881337", to: "#3f0718", accent: "#fda4af" },
  environnement: { from: "#3f6212", to: "#1a2e05", accent: "#bef264" },
  actualite: { from: "#374151", to: "#111827", accent: "#fbbf24" },
};

function normalizeForTheme(text: string) {
  return ` ${text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9' -]+/g, " ").replace(/\s+/g, " ")} `;
}

/** Thème visuel de l'article : mots du titre d'abord, puis du chapô et des mots-clés. */
export function editorialTheme(input: { title: string; excerpt?: string | null; tags?: string[] | string | null; category?: string | null }): { id: string; label: string } {
  const title = normalizeForTheme(input.title ?? "");
  const rest = normalizeForTheme(`${input.excerpt ?? ""} ${Array.isArray(input.tags) ? input.tags.join(" ") : input.tags ?? ""}`);
  const has = (text: string, keyword: string) => {
    const word = keyword.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${word}([^a-z0-9]|$)`).test(text);
  };
  for (const text of [title, rest]) {
    let best: Theme | null = null;
    let bestHits = 0;
    for (const theme of THEMES) {
      const hits = theme.keywords.filter((keyword) => has(text, keyword)).length;
      if (hits > bestHits) { best = theme; bestHits = hits; }
    }
    if (best) return { id: best.id, label: best.label };
  }
  const slug = brandCategorySlug(input.category);
  return { id: slug, label: brandCategoryLabel(slug) };
}

/**
 * Illustration éditoriale adaptée au sujet, utilisée seulement quand aucune
 * photographie pertinente et libre de droits n'existe : thème écrit en toutes lettres,
 * sans aucun pictogramme (choix de la rédaction, 27/12/2026). Le site public ne
 * l'affiche pas : l'article y paraît sans image. Couleurs propres à la rubrique (jamais
 * le fond bleu générique), logo « Bobo-News.com » en haut à gauche et rubrique
 * en haut à droite. Le titre de l'article n'y figure pas : l'image ne remplace
 * pas le titre et ne simule aucune photographie.
 */
export function buildEditorialSvg(input: { title: string; category?: string | null; excerpt?: string | null; tags?: string[] | string | null }): string {
  const slug = brandCategorySlug(input.category);
  const badge = BRAND_CATEGORY_BADGES[slug];
  const label = brandCategoryLabel(slug);
  const style = CATEGORY_STYLE[slug] ?? CATEGORY_STYLE.actualite;
  const theme = editorialTheme(input);
  const logo = BRAND_LOGO_BADGE;
  const tricolor = slug === "france" ? `<rect x="0" y="${HEIGHT - 10}" width="400" height="10" fill="#1d4ed8"/><rect x="400" y="${HEIGHT - 10}" width="400" height="10" fill="#ffffff"/><rect x="800" y="${HEIGHT - 10}" width="400" height="10" fill="#ef4444"/>` : `<rect x="0" y="${HEIGHT - 8}" width="${WIDTH}" height="8" fill="${style.accent}" fill-opacity=".9"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeXml(`Bobo-News.com · ${label} : illustration éditoriale (${theme.label}) pour « ${input.title} »`)}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${style.from}"/><stop offset="1" stop-color="${style.to}"/></linearGradient>
<radialGradient id="h" cx=".72" cy=".52" r=".55"><stop offset="0" stop-color="${style.accent}" stop-opacity=".22"/><stop offset="1" stop-color="${style.accent}" stop-opacity="0"/></radialGradient>
<pattern id="p" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#ffffff" fill-opacity=".07"/></pattern></defs>
<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#g)"/><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#p)"/><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#h)"/>
<image x="${BRAND_LAYOUT.logoLeft}" y="${BRAND_LAYOUT.logoTop}" width="${logo.width}" height="${logo.height}" href="data:image/png;base64,${logo.png}" xlink:href="data:image/png;base64,${logo.png}"/>
<image x="${WIDTH - BRAND_LAYOUT.categoryRight - badge.width}" y="${BRAND_LAYOUT.categoryTop}" width="${badge.width}" height="${badge.height}" href="data:image/png;base64,${badge.png}" xlink:href="data:image/png;base64,${badge.png}"/>
<rect x="80" y="372" width="64" height="6" rx="3" fill="${style.accent}"/>
<text x="80" y="450" font-family="Inter, Arial, sans-serif" font-size="58" font-weight="800" letter-spacing="-1" fill="#ffffff">${escapeXml(theme.label)}</text>
<text x="80" y="498" font-family="Inter, Arial, sans-serif" font-size="22" fill="#ffffff" fill-opacity=".72">Illustration éditoriale</text>
${tricolor}
</svg>`;
}

function brandCategoryLabel(slug: string) {
  return getCategory(slug)?.label ?? "Actualité";
}

async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Crée le visuel, le range dans la médiathèque (R2 + media_assets) et
 * l'associe à l'article. Retourne l'URL publique.
 */
export async function assignEditorialVisual(env: { DB: D1Database; MEDIA_BUCKET?: R2Bucket; MEDIA_PUBLIC_URL?: string }, table: "articles" | "article_drafts", articleId: string | number, article: { title: string; category?: string | null; excerpt?: string | null; tags?: string[] | string | null }, options: { touchUpdatedAt?: boolean } = {}) {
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
  const saved = await env.DB.prepare(`UPDATE ${table} SET image_url = ?, featured_image_url = ?, featured_image_media_id = ?, image_alt = ?, image_credit = ?, image_source = 'Bobo News',
      image_kind = '${EDITORIAL_VISUAL_KIND}', image_strategy = 'v4', image_status = 'ready', image_search_status = 'ready'${options.touchUpdatedAt === false ? "" : ", updated_at = CURRENT_TIMESTAMP"} WHERE id = ? AND COALESCE(featured_image_locked, 0) = 0`)
    .bind(publicUrl, publicUrl, mediaId, `Illustration éditoriale : ${article.title}`, EDITORIAL_VISUAL_CREDIT, articleId).run();
  if (saved.meta?.changes === 0) throw new Error("IMAGE_LOCKED");
  return { mediaId, publicUrl };
}
