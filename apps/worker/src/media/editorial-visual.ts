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

type Theme = { id: string; label: string; keywords: string[]; icon: string };

// Pictogrammes au trait (viewBox 0 0 200 200), blancs, centrés dans le médaillon.
const ICONS: Record<string, string> = {
  ball: '<circle cx="100" cy="100" r="70"/><path d="M100 62 l24 17 -9 28 h-30 l-9 -28z"/><path d="M100 30 v32 M124 79 l40 -12 M115 107 l22 30 M85 107 l-22 30 M76 79 l-40 -12"/>',
  oval: '<ellipse cx="100" cy="100" rx="78" ry="46" transform="rotate(-30 100 100)"/><path d="M62 122 L138 78 M84 96 l10 14 M98 88 l10 14 M112 80 l10 14"/>',
  bike: '<circle cx="55" cy="125" r="38"/><circle cx="145" cy="125" r="38"/><path d="M55 125 L85 70 H125 L145 125 M85 70 L100 125 L125 70 M78 58 h20"/>',
  racket: '<ellipse cx="88" cy="80" rx="48" ry="58" transform="rotate(-35 88 80)"/><path d="M118 122 L160 168 M60 50 l60 60 M50 80 l45 45 M80 40 l50 50"/><circle cx="160" cy="58" r="12"/>',
  medal: '<path d="M70 30 L100 90 L130 30"/><circle cx="100" cy="125" r="45"/><path d="M100 102 l7 15 16 2 -12 11 3 16 -14 -8 -14 8 3 -16 -12 -11 16 -2z"/>',
  ballot: '<rect x="45" y="95" width="110" height="75" rx="6"/><path d="M75 95 V40 h50 v55 M85 62 l10 10 20 -22 M70 120 h60"/>',
  columns: '<path d="M30 70 L100 35 L170 70 Z M40 165 h120 M35 180 h130"/><path d="M55 80 v80 M85 80 v80 M115 80 v80 M145 80 v80"/>',
  scales: '<path d="M100 35 v130 M60 170 h80 M45 60 h110"/><path d="M45 60 L20 115 h50 Z M155 60 L130 115 h50 Z"/><circle cx="100" cy="35" r="8"/>',
  chart: '<path d="M30 170 h145 M30 170 V30"/><rect x="50" y="120" width="22" height="50"/><rect x="88" y="90" width="22" height="80"/><rect x="126" y="60" width="22" height="110"/><path d="M45 105 L90 70 L120 85 L170 40 M150 40 h20 v20"/>',
  chip: '<rect x="55" y="55" width="90" height="90" rx="8"/><rect x="80" y="80" width="40" height="40"/><path d="M75 55 V30 M100 55 V30 M125 55 V30 M75 145 v25 M100 145 v25 M125 145 v25 M55 75 H30 M55 100 H30 M55 125 H30 M145 75 h25 M145 100 h25 M145 125 h25"/>',
  rocket: '<path d="M100 25 C130 50 135 95 125 135 H75 C65 95 70 50 100 25 Z"/><circle cx="100" cy="80" r="14"/><path d="M75 115 L50 145 L78 140 M125 115 L150 145 L122 140 M88 150 L100 180 L112 150"/>',
  atom: '<circle cx="100" cy="100" r="10"/><ellipse cx="100" cy="100" rx="75" ry="28"/><ellipse cx="100" cy="100" rx="75" ry="28" transform="rotate(60 100 100)"/><ellipse cx="100" cy="100" rx="75" ry="28" transform="rotate(120 100 100)"/>',
  health: '<path d="M82 18 h36 v40 h40 v36 h-40 v40 h-36 v-40 H42 V58 h40 Z"/><path d="M18 170 h48 l12 -18 16 34 14 -26 h74"/>',
  sun: '<circle cx="100" cy="100" r="38"/><path d="M100 22 v26 M100 152 v26 M22 100 h26 M152 100 h26 M45 45 l18 18 M137 137 l18 18 M45 155 l18 -18 M137 63 l18 -18"/>',
  leaf: '<path d="M40 165 C40 80 90 35 170 35 C170 115 125 165 40 165 Z"/><path d="M40 165 L130 75 M85 120 h35 M70 105 V75"/>',
  rain: '<path d="M55 115 a30 30 0 0 1 10 -58 a42 42 0 0 1 80 10 a26 26 0 0 1 0 48 Z"/><path d="M70 135 l-10 25 M100 135 l-10 25 M130 135 l-10 25"/>',
  globe: '<circle cx="100" cy="100" r="72"/><ellipse cx="100" cy="100" rx="32" ry="72"/><path d="M28 100 h144 M38 62 h124 M38 138 h124"/>',
  film: '<rect x="30" y="70" width="140" height="95" rx="6"/><path d="M30 70 L40 35 L172 55 L170 70 M62 40 l-6 26 M96 45 l-6 26 M130 50 l-6 26"/><path d="M85 95 v45 l38 -22 z"/>',
  music: '<path d="M80 150 V50 L160 35 V130"/><circle cx="62" cy="150" r="20"/><circle cx="142" cy="130" r="20"/><path d="M80 75 L160 60"/>',
  book: '<path d="M100 55 C80 42 50 40 25 45 V160 C50 155 80 158 100 170 C120 158 150 155 175 160 V45 C150 40 120 42 100 55 Z M100 55 V170"/>',
  gamepad: '<path d="M55 70 h90 c28 0 40 40 35 70 c-4 22 -26 26 -38 10 l-14 -18 h-56 l-14 18 c-12 16 -34 12 -38 -10 c-5 -30 7 -70 35 -70 Z"/><path d="M62 100 h30 M77 85 v30"/><circle cx="130" cy="92" r="6"/><circle cx="145" cy="110" r="6"/>',
  train: '<rect x="50" y="35" width="100" height="115" rx="18"/><path d="M50 95 h100 M70 60 h60"/><circle cx="75" cy="122" r="8"/><circle cx="125" cy="122" r="8"/><path d="M70 150 L50 178 M130 150 L150 178"/>',
  school: '<path d="M15 80 L100 45 L185 80 L100 115 Z"/><path d="M50 95 v45 c25 20 75 20 100 0 V95 M175 85 v50"/>',
  people: '<circle cx="70" cy="70" r="22"/><circle cx="135" cy="70" r="22"/><path d="M30 165 c0 -45 80 -45 80 0 M95 165 c0 -45 80 -45 80 0"/>',
  news: '<rect x="35" y="40" width="130" height="120" rx="6"/><path d="M55 65 h90 M55 90 h40 M55 110 h40 M55 130 h40 M110 90 h35 v40 h-35 z"/>',
  france: '<path d="M100 25 L165 60 L170 135 L100 175 L35 140 L30 62 Z"/><path d="M100 25 V175"/>',
};

const THEMES: Theme[] = [
  { id: "football", label: "Football", icon: "ball", keywords: ["football", "foot", "ligue 1", "ligue des champions", "coupe du monde", "mondial", "euro 20", "attaquant", "gardien", "penalty", "les bleus", "psg", "fifa", "uefa"] },
  { id: "rugby", label: "Rugby", icon: "oval", keywords: ["rugby", "top 14", "xv de france", "six nations"] },
  { id: "cyclisme", label: "Cyclisme", icon: "bike", keywords: ["tour de france", "cyclisme", "cycliste", "peloton", "maillot jaune", "velo"] },
  { id: "tennis", label: "Tennis", icon: "racket", keywords: ["tennis", "roland-garros", "roland garros", "wimbledon", "us open", "open d'australie"] },
  { id: "jeux", label: "Compétition", icon: "medal", keywords: ["jeux olympiques", "olympique", "athletisme", "medaille", "championnat du monde", "ufc", "boxe", "natation", "formule 1", "f1"] },
  { id: "election", label: "Élections", icon: "ballot", keywords: ["election", "elections", "scrutin", "presidentielle", "legislatives", "municipales", "europeennes", "primaire", "sondage", "candidat", "candidature", "vote"] },
  { id: "justice", label: "Justice", icon: "scales", keywords: ["justice", "tribunal", "proces", "juge", "cour d'appel", "cour de cassation", "condamne", "garde a vue", "mis en examen", "enquete judiciaire", "avocat", "plainte", "parquet"] },
  { id: "institutions", label: "Institutions", icon: "columns", keywords: ["assemblee nationale", "senat", "depute", "deputes", "senateur", "gouvernement", "ministre", "premier ministre", "projet de loi", "proposition de loi", "parlement", "conseil constitutionnel", "elysee", "matignon"] },
  { id: "espace", label: "Espace", icon: "rocket", keywords: ["espace", "spatial", "nasa", "esa", "fusee", "satellite", "lune", "mars", "astronaute", "spacex"] },
  { id: "ia", label: "Intelligence artificielle", icon: "chip", keywords: ["intelligence artificielle", " ia ", "chatgpt", "openai", "algorithme", "puce", "semi-conducteur", "nvidia", "data center"] },
  { id: "numerique", label: "Numérique", icon: "chip", keywords: ["numerique", "smartphone", "logiciel", "application", "cyberattaque", "cybersecurite", "internet", "reseaux sociaux", "apple", "google", "microsoft", "meta", "esim"] },
  { id: "jeux-video", label: "Jeux vidéo", icon: "gamepad", keywords: ["jeu video", "jeux video", "gaming", "xbox", "playstation", "nintendo", "minecraft", "console"] },
  { id: "sante", label: "Santé", icon: "health", keywords: ["sante", "hopital", "medecin", "maladie", "epidemie", "vaccin", "virus", "ebola", "cancer", "patients", "soins", "vitamine"] },
  { id: "climat", label: "Climat", icon: "sun", keywords: ["climat", "climatique", "canicule", "chaleur", "secheresse", "rechauffement", "temperatures"] },
  { id: "intemperies", label: "Intempéries", icon: "rain", keywords: ["inondation", "inondations", "tempete", "orage", "crue", "pluies", "cyclone", "ouragan"] },
  { id: "environnement", label: "Environnement", icon: "leaf", keywords: ["environnement", "biodiversite", "pollution", "foret", "recyclage", "energie renouvelable", "nucleaire", "eolien", "agriculture", "agriculteurs"] },
  { id: "economie", label: "Économie", icon: "chart", keywords: ["economie", "economique", "bourse", "inflation", "croissance", "milliards", "chomage", "emploi", "entreprise", "budget", "dette", "impots", "salaires", "prix", "soldes", "commerce"] },
  { id: "cinema", label: "Cinéma et séries", icon: "film", keywords: ["cinema", "film", "serie", "festival de cannes", "realisateur", "realisatrice", "documentaire", "television", "audiences"] },
  { id: "musique", label: "Musique", icon: "music", keywords: ["musique", "chanteur", "chanteuse", "concert", "album", "chanson", "rappeur", "festival", "radio"] },
  { id: "livres", label: "Livres", icon: "book", keywords: ["livre", "roman", "ecrivain", "litterature", "prix goncourt", "bande dessinee"] },
  { id: "transports", label: "Transports", icon: "train", keywords: ["sncf", "train", "trains", "transport", "aerien", "avion", "aeroport", "greve", "autoroute", "voiture"] },
  { id: "education", label: "Éducation", icon: "school", keywords: ["ecole", "eleves", "enseignants", "professeurs", "universite", "etudiants", "baccalaureat", "bac ", "education"] },
  { id: "diplomatie", label: "International", icon: "globe", keywords: ["diplomatie", "diplomatique", "sommet", "otan", "onu", "nations unies", "union europeenne", "frappes", "conflit", "guerre", "cessez-le-feu", "ambassade"] },
];

const CATEGORY_STYLE: Record<string, { from: string; to: string; accent: string; icon: string }> = {
  france: { from: "#2b2f36", to: "#14161a", accent: "#ef4444", icon: "france" },
  international: { from: "#25303b", to: "#121820", accent: "#f59e0b", icon: "globe" },
  politique: { from: "#5b1a2a", to: "#2a0a13", accent: "#fda4af", icon: "columns" },
  technologie: { from: "#33175a", to: "#150a26", accent: "#c4b5fd", icon: "chip" },
  divertissement: { from: "#831843", to: "#3b0a20", accent: "#f9a8d4", icon: "film" },
  "faits-divers": { from: "#4c0519", to: "#1f0209", accent: "#fda4af", icon: "news" },
  justice: { from: "#1e293b", to: "#0b1120", accent: "#cbd5e1", icon: "columns" },
  lifestyle: { from: "#7c2d12", to: "#2a0f05", accent: "#fed7aa", icon: "people" },
  sport: { from: "#14532d", to: "#052e16", accent: "#86efac", icon: "medal" },
  science: { from: "#134e4a", to: "#042f2e", accent: "#5eead4", icon: "atom" },
  culture: { from: "#7c2d12", to: "#3b1206", accent: "#fdba74", icon: "film" },
  economie: { from: "#3f3f46", to: "#18181b", accent: "#facc15", icon: "chart" },
  societe: { from: "#57534e", to: "#292524", accent: "#fcd34d", icon: "people" },
  sante: { from: "#881337", to: "#3f0718", accent: "#fda4af", icon: "health" },
  environnement: { from: "#3f6212", to: "#1a2e05", accent: "#bef264", icon: "leaf" },
  actualite: { from: "#374151", to: "#111827", accent: "#fbbf24", icon: "news" },
};

function normalizeForTheme(text: string) {
  return ` ${text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9' -]+/g, " ").replace(/\s+/g, " ")} `;
}

/** Thème visuel de l'article : mots du titre d'abord, puis du chapô et des mots-clés. */
export function editorialTheme(input: { title: string; excerpt?: string | null; tags?: string[] | string | null; category?: string | null }): { id: string; label: string; icon: string } {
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
    if (best) return { id: best.id, label: best.label, icon: best.icon };
  }
  const slug = brandCategorySlug(input.category);
  const style = CATEGORY_STYLE[slug] ?? CATEGORY_STYLE.actualite;
  return { id: slug, label: brandCategoryLabel(slug), icon: style.icon };
}

/**
 * Illustration éditoriale adaptée au sujet, utilisée seulement quand aucune
 * photographie pertinente et libre de droits n'existe : pictogramme du thème
 * (football, justice, élections, santé…), couleurs propres à la rubrique (jamais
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
  const icon = ICONS[theme.icon] ?? ICONS.news;
  const logo = BRAND_LOGO_BADGE;
  const tricolor = slug === "france" ? `<rect x="0" y="${HEIGHT - 10}" width="400" height="10" fill="#1d4ed8"/><rect x="400" y="${HEIGHT - 10}" width="400" height="10" fill="#ffffff"/><rect x="800" y="${HEIGHT - 10}" width="400" height="10" fill="#ef4444"/>` : `<rect x="0" y="${HEIGHT - 8}" width="${WIDTH}" height="8" fill="${style.accent}" fill-opacity=".9"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeXml(`Bobo-News.com · ${label} : illustration éditoriale (${theme.label}) pour « ${input.title} »`)}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${style.from}"/><stop offset="1" stop-color="${style.to}"/></linearGradient>
<radialGradient id="h" cx=".72" cy=".52" r=".55"><stop offset="0" stop-color="${style.accent}" stop-opacity=".22"/><stop offset="1" stop-color="${style.accent}" stop-opacity="0"/></radialGradient>
<pattern id="p" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#ffffff" fill-opacity=".07"/></pattern></defs>
<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#g)"/><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#p)"/><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#h)"/>
<circle cx="860" cy="360" r="215" fill="#ffffff" fill-opacity=".05" stroke="${style.accent}" stroke-opacity=".55" stroke-width="3"/>
<circle cx="860" cy="360" r="250" fill="none" stroke="#ffffff" stroke-opacity=".08" stroke-width="1.5"/>
<g transform="translate(720 220) scale(1.4)" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".92">${icon}</g>
<image x="${BRAND_LAYOUT.logoLeft}" y="${BRAND_LAYOUT.logoTop}" width="${logo.width}" height="${logo.height}" href="data:image/png;base64,${logo.png}" xlink:href="data:image/png;base64,${logo.png}"/>
<image x="${WIDTH - BRAND_LAYOUT.categoryRight - badge.width}" y="${BRAND_LAYOUT.categoryTop}" width="${badge.width}" height="${badge.height}" href="data:image/png;base64,${badge.png}" xlink:href="data:image/png;base64,${badge.png}"/>
<rect x="80" y="372" width="64" height="6" rx="3" fill="${style.accent}"/>
<text x="80" y="450" font-family="Inter, Arial, sans-serif" font-size="58" font-weight="800" letter-spacing="-1" fill="#ffffff">${escapeXml(theme.label)}</text>
<text x="80" y="498" font-family="Inter, Arial, sans-serif" font-size="22" fill="#ffffff" fill-opacity=".72">Illustration éditoriale · aucune photographie disponible</text>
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
