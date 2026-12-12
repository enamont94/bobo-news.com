/**
 * Illustration générée par IA (Cloudflare Workers AI, modèle FLUX.1 schnell, quota
 * gratuit) : dernier recours quand aucune vraie photo pertinente et libre de droits
 * n'a été trouvée, et seulement pour un sujet abstrait.
 *
 * Règles :
 * - jamais de personne réelle, de match, de compétition ni d'événement précis (une
 *   scène inventée passerait pour une photo de ce qui s'est passé) ;
 * - jamais pour un sujet tragique ou judiciaire (décès, attentat, guerre, procès…) ;
 * - mention « Illustration générée par IA » sur l'image et dans le crédit ;
 * - logo Bobo-News.com en haut à gauche, rubrique en haut à droite (même signature
 *   que les photos) ;
 * - nouveaux articles uniquement (appelé par le pipeline photo, jamais en lot).
 */
import type { D1Database, ImagesBinding, R2Bucket } from "@cloudflare/workers-types";
import { canSpendNeurons, neuronsUsedToday, recordNeurons, type AiBinding } from "../content/workers-ai";
import { analyzeArticle } from "./photo-engine";
import { BRAND_HEIGHT, BRAND_LAYOUT, BRAND_WIDTH, brandCategorySlug } from "./brand-layout";
import { BRAND_CATEGORY_BADGES, BRAND_LOGO_BADGE } from "./brand-assets.generated";
import { AI_LABEL_BADGE } from "./ai-label.generated";

export const AI_ILLUSTRATION_MODEL = "@cf/black-forest-labs/flux-1-schnell";
export const AI_ILLUSTRATION_KIND = "generated";
export const AI_ILLUSTRATION_PROVIDER = "workers-ai-flux";
export const AI_ILLUSTRATION_CREDIT = "Illustration générée par IA (Cloudflare Workers AI, modèle FLUX.1 schnell) · Signature Bobo News";
/** Coût estimé d'une image 1024×1024 en 8 étapes (4 tuiles de 512 px + 8 étapes). */
export const AI_ILLUSTRATION_NEURONS = 100;
const STEPS = 8;

type ArticleForIllustration = { title: string; category?: string | null; excerpt?: string | null; summary?: string | null; content?: string | null; tags?: string[] | string | null };

/** Sujets tragiques, judiciaires ou d'actualité précise : une image inventée serait trompeuse ou déplacée.
 * Racines sans limite de fin (pluriels, dérivés : « affrontements », « meurtriers ») ; un refus de trop est sans risque. */
const SENSITIVE = /\b(mort|morte|morts|d[ée]c[èe]s|d[ée]c[ée]d|tu[ée]e?s?|meurtr|assassin|attentat|terror|guerre|bombard|frappe|missile|massacre|victime|bless[ée]|agress|viol|otage|suicide|incendie|explosion|crash|s'[ée]crase|accident|catastrophe|s[ée]isme|inondation|ouragan|affrontement|[ée]meute|manifestation|manifestant|gr[èe]ve|rassemblement|proc[èe]s|condamn|mis en examen|garde à vue|enqu[êe]te|inculp|tribunal|hommage|obs[èe]ques|fun[ée]railles|[ée]lection|scrutin|sondage|match|finale|championnat|coupe du monde|jeux olympiques)/iu;
/** Nom propre de personne (deux mots capitalisés qui se suivent, particules comprises). */
const PERSON_NAME = /(?:^|[\s«"“(])(\p{Lu}[\p{Ll}'’-]+)\s+(?:(?:de|du|des|d'|d’|van|von|der|el|le|la|ben|bin|al)\s+)?\p{Lu}[\p{Ll}'’-]{2,}/gu;
/** Mots-outils en tête de phrase (« En Suisse », « Les Bleues ») : pas un prénom. */
const NOT_FIRST_NAMES = new Set(["en", "le", "la", "les", "l", "un", "une", "des", "du", "de", "au", "aux", "dans", "pour", "sur", "avec", "quand", "a", "à", "et", "ou", "pourquoi", "comment", "selon", "chez", "vers", "entre", "depuis", "apres", "après", "avant", "face"]);
function hasPersonName(title: string) {
  for (const match of ` ${title}`.matchAll(PERSON_NAME)) {
    if (!NOT_FIRST_NAMES.has(match[1].toLowerCase())) return true;
  }
  return false;
}

/**
 * L'article peut-il recevoir une illustration générée ? Retourne la raison du refus,
 * ou null si le sujet est abstrait (société, économie, technologie, environnement…).
 */
export function aiIllustrationRefusal(article: ArticleForIllustration): string | null {
  const category = (article.category ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (category.startsWith("sport")) return "RUBRIQUE_SPORT";
  const text = `${article.title} ${article.excerpt ?? article.summary ?? ""}`;
  if (SENSITIVE.test(text)) return "SUJET_SENSIBLE_OU_EVENEMENT";
  if (hasPersonName(article.title)) return "PERSONNE_OU_NOM_PROPRE";
  const analysis = analyzeArticle({ title: article.title, category: article.category ?? null, excerpt: article.excerpt ?? article.summary ?? "", content: article.content ?? "" } as Parameters<typeof analyzeArticle>[0]);
  if (analysis.subjectKind === "person" || analysis.subjectKind === "match" || analysis.subjectKind === "event") return `SUJET_${analysis.subjectKind.toUpperCase()}`;
  // Produit précis (voiture, fusée, smartphone d'une marque) : un rendu inventé tromperait.
  if (analysis.subjectKind === "product") return "PRODUIT_PRECIS";
  return null;
}

/** Description envoyée au modèle : le visuel prévu par la rédaction, sinon le titre, et des interdits stricts. */
export const AI_SCENE_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";
const SCENE_NEURONS = 5;
const SCENE_SYSTEM = "You write prompts for a photo generator illustrating French news headlines. Reply with ONE English sentence (max 35 words) describing a concrete, realistic, neutral scene made only of objects, places, landscapes or vehicles that faithfully evokes the headline's main subject. Do not invent details the headline does not imply. Never include people, hands, crowds, faces, silhouettes, text, numbers, signs, labels, screens, logos or flags. No preamble.";
/** Une scène qui mentionne quand même un humain est refusée (un faux « gagnant » ou un faux témoin serait trompeur). */
const HUMAN_IN_SCENE = /\b(person|people|man|men|woman|women|child|children|kid|boy|girl|player|winner|worker|crowd|hand|hands|face|faces|silhouette|portrait|figure|tourist|family|couple|someone|politician|protester|athlete|doctor|nurse|farmer|student|customer)s?\b/i;

/** Scène valide (anglais, objets et lieux seulement) ou null si la réponse du modèle ne convient pas. */
export function cleanScene(text: string | undefined | null): string | null {
  const scene = (text ?? "").replace(/^[\s"'«]+|[\s"'»]+$/g, "").replace(/\s+/g, " ").trim();
  if (scene.length < 20 || scene.length > 400 || HUMAN_IN_SCENE.test(scene)) return null;
  return scene;
}

/**
 * Description envoyée au générateur d'images. On ne réutilise pas la description d'image
 * rédigée avec l'article : elle met souvent en scène des personnes (« un joueur tenant
 * un ticket gagnant… »). La scène vient d'un petit modèle de texte qui ne décrit que des
 * objets et des lieux.
 */
export function aiIllustrationPrompt(scene: string) {
  return `${scene} Editorial documentary photograph, realistic, natural light, wide composition, empty of people.`;
}

async function sceneFor(env: Env, article: ArticleForIllustration) {
  const headline = `${article.title}${article.excerpt ? ` — ${article.excerpt.slice(0, 200)}` : ""}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const output = await env.AI!.run(AI_SCENE_MODEL, { messages: [{ role: "system", content: SCENE_SYSTEM }, { role: "user", content: headline }], max_tokens: 90 }) as { response?: string };
    const scene = cleanScene(output?.response);
    if (scene) return scene;
  }
  return null;
}

function decodeBase64(text: string) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function sha256Hex(bytes: ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

type Env = { DB: D1Database; AI?: AiBinding; IMAGES?: ImagesBinding; MEDIA_BUCKET?: R2Bucket; MEDIA_PUBLIC_URL?: string; WORKERS_AI_DAILY_NEURONS?: string; AI_ILLUSTRATION?: string };

/**
 * Génère, signe et range l'illustration, puis l'assigne à l'article.
 * Retourne null (avec la raison dans `trace`) si l'article n'est pas éligible ou si
 * le quota gratuit est entamé : l'article reste alors en attente d'une vraie photo.
 */
export async function assignAiIllustration(env: Env, table: "articles" | "article_drafts", articleId: string | number, article: ArticleForIllustration, trace: string[]) {
  if ((env.AI_ILLUSTRATION ?? "on").toLowerCase() === "off") { trace.push("illustration IA désactivée"); return null; }
  if (!env.AI || !env.IMAGES || !env.MEDIA_BUCKET || !env.MEDIA_PUBLIC_URL) { trace.push("illustration IA : liaisons manquantes"); return null; }
  const refusal = aiIllustrationRefusal(article);
  if (refusal) { trace.push(`illustration IA refusée : ${refusal}`); return null; }
  const budget = await neuronsUsedToday(env.DB);
  // Même réserve que l'assistant : la rédaction des articles du jour passe avant.
  if (budget.exhausted || !canSpendNeurons(budget.used, AI_ILLUSTRATION_NEURONS, "assist", Number(env.WORKERS_AI_DAILY_NEURONS) || 10_000)) { trace.push("illustration IA : quota gratuit réservé à la rédaction"); return null; }

  await recordNeurons(env.DB, "ai_illustration", AI_ILLUSTRATION_NEURONS + SCENE_NEURONS, true);
  const scene = await sceneFor(env, article);
  if (!scene) { trace.push("illustration IA : aucune scène sans personne obtenue"); return null; }
  trace.push(`illustration IA : scène « ${scene.slice(0, 160)} »`);
  const output = await env.AI.run(AI_ILLUSTRATION_MODEL, { prompt: aiIllustrationPrompt(scene), steps: STEPS }) as { image?: string };
  if (!output?.image) throw new Error("AI_ILLUSTRATION_EMPTY");
  const raw = decodeBase64(output.image);

  const badge = BRAND_CATEGORY_BADGES[brandCategorySlug(article.category)];
  const transformed = await env.IMAGES.input(new Response(raw).body!)
    .transform({ width: BRAND_WIDTH, height: BRAND_HEIGHT, fit: "cover", gravity: "center" })
    .draw(new Response(decodeBase64(BRAND_LOGO_BADGE.png)).body!, { top: BRAND_LAYOUT.logoTop, left: BRAND_LAYOUT.logoLeft })
    .draw(new Response(decodeBase64(badge.png)).body!, { top: BRAND_LAYOUT.categoryTop, right: BRAND_LAYOUT.categoryRight })
    .draw(new Response(decodeBase64(AI_LABEL_BADGE.png)).body!, { bottom: 16, right: 16 })
    .output({ format: "image/webp", quality: 84 });
  const bytes = await transformed.response().arrayBuffer();
  if (!bytes.byteLength) throw new Error("AI_ILLUSTRATION_PROCESSING_FAILED");

  const hash = await sha256Hex(bytes);
  const key = `articles/${articleId}/ai-${hash.slice(0, 16)}.webp`;
  await env.MEDIA_BUCKET.put(key, bytes, { httpMetadata: { contentType: "image/webp", cacheControl: "public, max-age=31536000, immutable" }, customMetadata: { provider: AI_ILLUSTRATION_PROVIDER, model: AI_ILLUSTRATION_MODEL, rightsStatus: "authorized" } });
  const publicUrl = `${env.MEDIA_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
  const mediaId = `media_${crypto.randomUUID()}`;
  const alt = `Illustration générée par IA : ${article.title}`.slice(0, 250);
  await env.DB.prepare(`INSERT INTO media_assets (id, original_source_url, original_source_domain, original_provider, original_result_id, storage_provider, storage_key_article, public_url_article, mime_type, extension, width, height, aspect_ratio, size_bytes, sha256_hash, title, alt_text, credit, copyright_notice, search_query, normalized_search_query, category, rights_status, validation_status)
    VALUES (?, ?, 'bobo-news.com', ?, 'generated', 'r2', ?, ?, 'image/webp', 'webp', ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, 'authorized', 'validated')`)
    .bind(mediaId, publicUrl, AI_ILLUSTRATION_PROVIDER, key, publicUrl, BRAND_WIDTH, BRAND_HEIGHT, BRAND_WIDTH / BRAND_HEIGHT, bytes.byteLength, hash, article.title, alt, AI_ILLUSTRATION_CREDIT,
      "Création Bobo News — illustration générée par IA (Workers AI, FLUX.1 schnell), aucune personne réelle", article.category ?? null).run();
  await env.DB.prepare(`UPDATE ${table} SET image_url = ?, featured_image_url = ?, featured_image_media_id = ?, image_alt = ?, image_credit = ?, image_source = 'Bobo News (IA)',
      image_kind = '${AI_ILLUSTRATION_KIND}', image_strategy = 'v4', image_status = 'ready', image_search_status = 'ready', updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
    .bind(publicUrl, publicUrl, mediaId, alt, AI_ILLUSTRATION_CREDIT, articleId).run();
  trace.push("illustration IA générée (sujet abstrait)");
  return { mediaId, publicUrl };
}
