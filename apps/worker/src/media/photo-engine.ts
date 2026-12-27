/**
 * Moteur de sélection photographique v5 (« la photo raconte la même actualité
 * que le titre »).
 *
 * 1. Analyse de l'article : entités (titre, chapô, début du texte, mots-clés),
 *    entité principale, adversaire, compétition, lieu, date de l'événement.
 * 2. Résolution des entités sur Wikipédia puis Wikidata : identifiant Q,
 *    libellés français, anglais et espagnol, nature (personne, équipe,
 *    entreprise, produit...).
 * 3. Requêtes multilingues construites autour de l'entité principale et de
 *    l'événement (jamais à partir de la seule rubrique), dont des requêtes
 *    « depicts » (haswbstatement:P180) sur Wikimedia Commons.
 * 4. Note sur 100 : entité 30, événement 25, fraîcheur 20, qualité 10,
 *    fiabilité de la source 10, cadrage 5. Les droits de réutilisation sont un
 *    prérequis (hasReusableLicense), pas un critère. Rejet sous 75/100.
 *
 * Les fonctions d'analyse et de notation sont pures (testées sans réseau) ;
 * les appels réseau passent par un `fetcher` injectable.
 */
import type { ImageCandidate } from "./media-types";
import { hasReusableLicense } from "./photo-rights";
import { isUsablePhoto } from "./article-image-pipeline";
import { entityCandidates, isGeographicDescription, isNamedEntityDescription, normalizeWords } from "./photo-retrofit";

export const PHOTO_MIN_SCORE = 75;
export const PHOTO_ENGINE_VERSION = "v5";
const USER_AGENT = "BoboNewsPhotoEngine/5.0 (https://bobo-news.com; photo libre de droits)";

/* ------------------------------------------------------------------ */
/* 1. Analyse de l'article                                              */
/* ------------------------------------------------------------------ */

export type ArticleForPhoto = {
  id?: string | number;
  title: string;
  excerpt?: string | null;
  content?: string | null;
  tags?: string | string[] | null;
  category?: string | null;
  publishedAt?: string | null;
};

export type PhotoAnalysis = {
  entities: string[];
  mainEntity: string | null;
  opponents: string[];
  competition: string | null;
  location: string | null;
  eventWords: string[];
  eventDate: string;
  year: number;
  subjectKind: "match" | "person" | "product" | "organization" | "event" | "topic";
  /** Mots du titre (normalisés) servant de contrôle de pertinence. */
  titleTerms: string[];
  /** Discipline d'un article de sport (aide à résoudre « Rennes » en club et non en ville). */
  sport: string | null;
  /** Décès, hommage, rétrospective : une photo d'archive datée est la bonne illustration. */
  retrospective: boolean;
  /** Contexte du titre « Haïti : la commune de Carrefour… » : précise la recherche d'entité. */
  context?: string | null;
};

const COMPETITIONS: Array<[RegExp, string, string]> = [
  [/ligue des champions|champions league/i, "Ligue des champions", "UEFA Champions League"],
  [/ligue europa|europa league/i, "Ligue Europa", "UEFA Europa League"],
  [/ligue conf[ée]rence|conference league/i, "Ligue Conférence", "UEFA Conference League"],
  [/coupe du monde|mondial\b|world cup/i, "Coupe du monde", "World Cup"],
  [/copa am[ée]rica/i, "Copa América", "Copa América"],
  [/\beuro\s*20\d\d|championnat d'europe/i, "Championnat d'Europe", "European Championship"],
  [/coupe d'afrique|\bcan\s*20\d\d/i, "Coupe d'Afrique des nations", "Africa Cup of Nations"],
  [/jeux olympiques|\bjo\s*20\d\d|olympi/i, "Jeux olympiques", "Olympic Games"],
  [/mondiaux|championnats? du monde/i, "Championnats du monde", "World Championships"],
  [/roland[- ]garros/i, "Roland-Garros", "French Open"],
  [/wimbledon/i, "Wimbledon", "Wimbledon Championships"],
  [/tour de france/i, "Tour de France", "Tour de France"],
  [/six nations/i, "Tournoi des Six Nations", "Six Nations Championship"],
  [/top 14/i, "Top 14", "Top 14"],
  [/ligue 1/i, "Ligue 1", "Ligue 1"],
  [/premier league/i, "Premier League", "Premier League"],
  [/formule 1|\bf1\b|grand prix/i, "Formule 1", "Formula One"],
  [/festival de cannes/i, "Festival de Cannes", "Cannes Film Festival"],
  [/salon (?:de l')?auto|mondial de l'auto/i, "Mondial de l'automobile", "Motor Show"],
  [/\bcop\s?\d{2}\b/i, "COP", "COP"],
];

/** Compétitions non sportives : reconnues hors contexte sportif. */
const NON_SPORT_COMPETITIONS = new Set(["Festival de Cannes", "Mondial de l'automobile", "COP"]);

/** [motif, mots de recherche, réservé au sport] : « victoire » ou « face à » en politique ne sont pas un match. */
const EVENT_WORDS: Array<[RegExp, string[], boolean?]> = [
  [/victoire|bat |battu|s'impose|gagne|remporte|sacr[ée]|titre/i, ["celebration", "celebrating", "victory", "célébration", "celebración"], true],
  [/match|rencontre|affronte|face à| contre |\d+\s*[-–]\s*\d+/i, ["match", "game", "partido"], true],
  [/sommet|r[ée]union|conf[ée]rence/i, ["summit", "meeting", "sommet"]],
  [/[ée]lection|scrutin|vote|candidat/i, ["election", "campaign", "élection"]],
  [/discours|annonce|d[ée]clare|conf[ée]rence de presse/i, ["speech", "press conference", "discours"]],
  [/lancement|d[ée]collage|fus[ée]e/i, ["launch", "rocket", "lancement"]],
  [/concert|tourn[ée]e/i, ["concert", "live"]],
  [/proc[èe]s|tribunal|audience/i, ["court", "trial", "tribunal"]],
  [/salon|pr[ée]sentation|d[ée]voil/i, ["presentation", "unveiling", "show"]],
];

function textOf(article: ArticleForPhoto) {
  const content = (article.content ?? "").replace(/[#*_>`]/g, " ").slice(0, 1400);
  return `${article.title}. ${article.excerpt ?? ""}. ${content}`;
}

function tagsOf(article: ArticleForPhoto): string {
  return Array.isArray(article.tags) ? article.tags.join(",") : (article.tags ?? "");
}

/** Score « A 2-1 B » ou « A - B » dans un titre de sport. */
export function matchTeams(title: string): string[] {
  const score = title.match(/^(.{2,40}?)\s+\d{1,2}\s*[-–]\s*\d{1,2}\s+(.{2,40}?)(?:\s*[:,(]|$)/);
  if (score) return [score[1].trim(), score[2].trim()];
  const versus = title.match(/^([A-ZÀ-Ý][\p{L}' .-]{1,30}?)\s*[-–]\s*([A-ZÀ-Ý][\p{L}' .-]{1,30}?)\s*:/u);
  if (versus) return [versus[1].trim(), versus[2].trim()];
  return [];
}

const LEADING_NOUNS = /^(?:(?:la |le |l['’])?(?:pdg|patron|patronne|président|presidente|présidente|president|ministre|directeur|directrice|fondateur|fondatrice|étude|etude|mort|décès|deces|disparition|procès|proces|affaire|hommage|inquiétude|inquietude|victoire|défaite|defaite|budget|réforme|reforme|guerre|crise|scandale|enquête|enquete|retour|succès|succes|candidature|campagne|visite|discours|interview|portrait|biopic|film|livre|exposition)(?:\s+(?:de la|de l['’]|du|des|de|d['’]|à|a|en|au))?\s*)+/i;
const TRAILING_NOISE = /\s+(?:le|la|les|du|de|en|à|au)?\s*(?:\d{1,4}|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?:\s+\d{1,2})?$/i;
const NOT_ENTITIES = new Set(["selon", "contrairement", "l entreprise", "l enquete", "l association", "l implant", "l enseigne", "l objectif", "l annonce", "l edition", "cette", "c est", "francais", "francaise", "europeens", "ligue", "cour", "code", "station", "terre", "direction", "union", "agence", "centre", "avant", "apres", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche", "ia", "france", "europe", "monde", "etat", "gouvernement", "noel", "adn", "securite", "assemblee", "senat national", "cybermenaces", "chinois", "americain", "americains", "russe", "russes", "ukrainien", "ukrainiens", "israelien", "israeliens", "iranien", "iraniens", "allemand", "britannique", "europeen", "europeenne"]);
/** Échéances électorales : contexte, jamais une entité photographiable. */
const ELECTION_WORDS = /^(?:pr[ée]sidentielle|l[ée]gislatives|municipales|europ[ée]ennes|r[ée]gionales|s[ée]natoriales|[ée]lections?)\b/i;
/** Institutions dont le nom contient une minuscule (« Assemblée nationale ») : non captées par les majuscules. */
const INSTITUTIONS = /\b(Assembl[ée]e nationale|Conseil constitutionnel|Conseil d'[ÉE]tat|Cour de cassation|Cour des comptes|S[ée]curit[ée] sociale|Banque centrale europ[ée]enne|Commission europ[ée]enne|Parlement europ[ée]en|Union europ[ée]enne|Nations unies|Maison-Blanche|Station spatiale internationale)\b/;
const MEDIA_NAMES = /^(franceinfo|france 24|france inter|france bleu|rfi|numerama|afp|reuters|ap|bbc|rmc sport|bfmtv|tf1 info|europe 1|rtl|lci|lcp|public s[ée]nat|le monde|le figaro|lib[ée]ration|ouest-france|ouest france|le parisien|20 minutes|l'[ée]quipe|le point|l'express|les [ée]chos|mediapart|huffpost|sud ouest|la provence|la d[ée]p[êe]che|actu\.fr|01net|frandroid|clubic|the verge|techcrunch)$/i;

/** Nettoie une mention : fragment de phrase coupé au point, préfixe commun (« Mort de »), date finale. */
export function cleanMention(value: string): string {
  let cleaned = value.split(/\.\s/)[0].replace(/[.,;:]+$/, "").trim();
  // « L'affouage » : article élidé devant une minuscule → nom commun (écarté ensuite).
  cleaned = cleaned.replace(LEADING_NOUNS, "").replace(TRAILING_NOISE, "").replace(/^(?:[LlDd]['’])(?=\p{L})/u, "").trim();
  // Mention répétée par la capture (« Suisse En Suisse », « Marine Le Pen Marine Le »).
  const words = cleaned.split(/\s+/);
  for (let size = 1; size <= Math.floor(words.length / 2); size++) {
    const head = words.slice(0, size).join(" ").toLowerCase();
    const later = words.findIndex((_, index) => index >= size && words.slice(index, index + size).join(" ").toLowerCase() === head);
    if (later > 0) { cleaned = words.slice(0, later).join(" ").replace(/\s+(?:en|à|au|de|du)$/i, ""); break; }
  }
  return cleaned.trim();
}

/** Position relative d'une entité dans le titre (nom complet, ou nom de famille seul : « Mélenchon »), sinon -1. */
function titlePosition(norm: string, titleNorm: string): number {
  const full = titleNorm.indexOf(` ${norm} `);
  if (full >= 0) return full / Math.max(1, titleNorm.length);
  const words = norm.split(" ");
  const last = words[words.length - 1];
  if (words.length > 1 && last.length > 3) {
    const tail = titleNorm.indexOf(` ${last} `);
    if (tail >= 0) return tail / Math.max(1, titleNorm.length);
  }
  return -1;
}

/**
 * Entités de l'article classées : citées dans le titre d'abord, puis par
 * fréquence dans le texte. Un mot capitalisé en tête de titre (« Maserati
 * s'allie… ») est retenu s'il n'apparaît jamais en minuscules dans le texte.
 */
export function rankedEntities(article: ArticleForPhoto): string[] {
  const text = textOf(article);
  const raw = entityCandidates({ title: article.title, excerpt: `${article.excerpt ?? ""} ${(article.content ?? "").slice(0, 900)}`, tags: tagsOf(article) });
  const first = article.title.match(/^(?:[«"“]\s*)?([A-ZÀ-Ý][\p{L}0-9-]{2,})/u)?.[1];
  for (const match of text.matchAll(new RegExp(INSTITUTIONS.source, "g"))) raw.push(match[1]);
  if (first && !new RegExp(`(^|[^\\p{L}])${first.toLowerCase()}([^\\p{L}]|$)`, "u").test(text.replace(new RegExp(first, "g"), ""))) raw.unshift(first);
  const titleNorm = ` ${normalizeWords(article.title)} `;
  const textNorm = ` ${normalizeWords(text)} `;
  const scored = new Map<string, { value: string; score: number; order: number }>();
  // Mots-clés de l'article (« frank miller ») : séparent deux noms collés d'un paragraphe à l'autre (« Marvel Frank Miller »).
  const tagNames = tagsOf(article).split(",").map((tag) => normalizeWords(tag)).filter((tag) => tag.split(" ").length >= 2);
  for (const [order, mention] of raw.entries()) {
    let value = cleanMention(mention);
    const glued = tagNames.find((tag) => ` ${normalizeWords(value)} `.includes(` ${tag} `) && normalizeWords(value) !== tag);
    if (glued) {
      const words = value.split(/\s+/);
      const size = glued.split(" ").length;
      const start = words.findIndex((_, index) => normalizeWords(words.slice(index, index + size).join(" ")) === glued);
      if (start >= 0) value = words.slice(start, start + size).join(" ");
    } else {
      // « Républicains Céline Imart » : fin de mention présente telle quelle dans le titre → mot précédent collé.
      const words = value.split(/\s+/);
      if (words.length >= 3 && titleNorm.includes(` ${normalizeWords(words.slice(1).join(" "))} `) && !titleNorm.includes(` ${normalizeWords(value)} `)) value = words.slice(1).join(" ");
    }
    const norm = normalizeWords(value);
    if (norm.length < 2 || NOT_ENTITIES.has(norm) || MEDIA_NAMES.test(value) || ELECTION_WORDS.test(value)) continue;
    // Mot-clé en minuscules (« jouets ia ») : notion, pas une entité photographiable.
    if (!/^\p{Lu}/u.test(value)) continue;
    // Nom de compétition : traité comme contexte d'événement, pas comme sujet.
    if (COMPETITIONS.some(([pattern]) => pattern.test(value)) && value.split(/\s+/).length <= 3 && !/\b(?:FC|club)\b/i.test(value)) continue;
    const words = norm.split(" ");
    const count = textNorm.split(` ${norm} `).length - 1;
    const position = titlePosition(norm, titleNorm);
    const inTitle = position >= 0;
    const titleIndex = inTitle ? position : 1;
    // Position dans le titre prépondérante : « Frank Miller, auteur de Batman » → Frank Miller.
    const score = (inTitle ? 8 - titleIndex * 6 : 0) + Math.min(count, 6) * 0.6 + (words.length > 1 ? 1 : 0);
    // Une mention plus courte incluse dans une plus longue (« Miller » / « Frank Miller ») fusionne.
    const longer = [...scored.values()].find((item) => ` ${normalizeWords(item.value)} `.includes(` ${norm} `) || ` ${norm} `.includes(` ${normalizeWords(item.value)} `));
    if (longer) {
      if (words.length > normalizeWords(longer.value).split(" ").length) { scored.delete(normalizeWords(longer.value)); scored.set(norm, { value, score: Math.max(score, longer.score), order }); }
      else longer.score = Math.max(longer.score, score);
      continue;
    }
    scored.set(norm, { value, score, order });
  }
  return [...scored.values()].sort((a, b) => b.score - a.score || a.order - b.order).map((item) => item.value).slice(0, 8);
}

export function analyzeArticle(article: ArticleForPhoto): PhotoAnalysis {
  const text = textOf(article);
  const teams = matchTeams(article.title).map(cleanMention);
  const ranked = rankedEntities(article);
  const titleNorm = ` ${normalizeWords(article.title)} `;
  const fromTitle = ranked.filter((value) => titlePosition(normalizeWords(value), titleNorm) >= 0);
  const all = ranked;
  const entities = [...new Set([...teams, ...ranked].map((value) => value.trim()).filter(Boolean))].slice(0, 8);
  const sportWord = text.match(/\b(football|handball|rugby|basket(?:-ball)?|volley(?:-ball)?|tennis|natation|cyclisme|athlétisme|formule 1)\b/i)?.[1]?.toLowerCase() ?? null;
  const sportContext = /^sport/i.test(article.category ?? "") || teams.length > 0 || Boolean(sportWord);
  const competition = COMPETITIONS.find(([pattern, label]) => pattern.test(`${article.title} ${article.excerpt ?? ""}`) && (sportContext || NON_SPORT_COMPETITIONS.has(label)));
  const eventWords = [...new Set(EVENT_WORDS.filter(([pattern, , sportOnly]) => pattern.test(`${article.title} ${article.excerpt ?? ""}`) && (!sportOnly || sportContext)).flatMap(([, words]) => words))];
  const published = article.publishedAt && !Number.isNaN(Date.parse(article.publishedAt.replace(" ", "T"))) ? new Date(article.publishedAt.replace(" ", "T")) : new Date();
  // Main entity = first entity quoted in the headline (not the category, not a place when a person is cited).
  // Titre « Contexte : sujet » : le sujet nommé après les deux-points l'emporte, le contexte précise la recherche.
  // Deux-points hors citation (« Batman : The Dark Knight » est un titre d'œuvre, pas un contexte).
  const unquoted = article.title.replace(/«[^»]*»|"[^"]*"|“[^”]*”/g, (quoted) => quoted.replace(/:/g, "·"));
  const colon = unquoted.indexOf(" : ") > 0 ? unquoted.indexOf(" : ") : unquoted.indexOf(": ");
  const before = colon > 0 ? ` ${normalizeWords(article.title.slice(0, colon))} ` : "";
  const after = colon > 0 ? ` ${normalizeWords(article.title.slice(colon + 1))} ` : "";
  // Seule une personne nommée après les deux-points (« Sénégal : Diomaye Faye… ») passe devant le contexte.
  const personLike = (value: string) => !/^(?:the|le|la|les|l['’])\s/i.test(value) && /^\p{Lu}[\p{L}'’-]+(?:\s+\p{Lu}[\p{L}'’-]+){1,3}$/u.test(value);
  const afterColon = colon > 0 ? fromTitle
    .filter((value) => personLike(value) && titlePosition(normalizeWords(value), after) >= 0 && titlePosition(normalizeWords(value), before) < 0)
    .sort((a, b) => titlePosition(normalizeWords(a), titleNorm) - titlePosition(normalizeWords(b), titleNorm)) : [];
  const context = colon > 0 && !teams.length ? fromTitle.find((value) => titlePosition(normalizeWords(value), before) >= 0) ?? null : null;
  const mainEntity = teams[0] ?? afterColon[0] ?? fromTitle[0] ?? all[0] ?? null;
  const subjectKind: PhotoAnalysis["subjectKind"] = teams.length ? "match"
    : competition ? "event"
      : /\b(mod[èe]le|smartphone|iphone|galaxy|voiture|berline|suv|console|fus[ée]e|t[ée]lescope|levante|pixel)\b/i.test(text) ? "product"
        : mainEntity && /^[A-ZÀ-Ý][\p{Ll}-]+(?:\s+[A-ZÀ-Ý][\p{Ll}-]+){1,2}$/u.test(mainEntity) ? "person"
          : mainEntity ? "organization" : "topic";
  const location = entities.find((entity) => entity !== mainEntity && /\b(à|au|en)\s+$/i.test(text.slice(0, Math.max(0, text.indexOf(entity))).slice(-4))) ?? null;
  const titleTerms = normalizeWords(article.title).split(" ").filter((word) => word.length > 3);
  const sport = sportWord ?? (teams.length || /^sport/i.test(article.category ?? "") ? "football" : null);
  return {
    entities, mainEntity, opponents: teams.slice(1), competition: competition ? competition[1] : null,
    location, eventWords, eventDate: published.toISOString().slice(0, 10), year: published.getUTCFullYear(), subjectKind, titleTerms,
    sport: /^sport/i.test(article.category ?? "") || teams.length ? sport : null,
    context: context && context !== mainEntity ? context : null,
    retrospective: /\b(mort|morte|meurt|décès|décède|disparition|disparu|nécrologie|hommage|rétrospective|il y a \d+ ans|anniversaire|biopic|histoire de)\b/i.test(`${article.title} ${article.excerpt ?? ""}`),
  };
}

/* ------------------------------------------------------------------ */
/* 2. Entités résolues (Wikipédia + Wikidata)                           */
/* ------------------------------------------------------------------ */

export type ResolvedEntity = {
  mention: string;
  qid: string;
  title: string;
  description: string;
  labels: { fr?: string; en?: string; es?: string };
  kind: "person" | "team" | "organization" | "product" | "place" | "event" | "other";
};

/** Nature d'une entité d'après ses classes Wikidata (P31). */
export function entityKind(instanceOf: string[], description = ""): ResolvedEntity["kind"] {
  const set = new Set(instanceOf);
  if (set.has("Q5")) return "person";
  if (["Q6979593", "Q476028", "Q847017", "Q12973014", "Q1194951", "Q15944511"].some((q) => set.has(q))) return "team";
  if (["Q1656682", "Q27020041", "Q2990963", "Q46970", "Q13406554", "Q18608583"].some((q) => set.has(q))) return "event";
  if (["Q4830453", "Q783794", "Q891723", "Q6881511", "Q43229", "Q7210356", "Q327333", "Q2659904", "Q163740", "Q7278"].some((q) => set.has(q))) return "organization";
  if (["Q3231690", "Q1420", "Q22811662", "Q15142889", "Q7397", "Q2424752", "Q1183543", "Q19723451", "Q11424", "Q5398426", "Q7889"].some((q) => set.has(q))) return "product";
  if (isGeographicDescription(description)) return "place";
  return "other";
}

/* ------------------------------------------------------------------ */
/* 3. Requêtes                                                          */
/* ------------------------------------------------------------------ */

export type PhotoQuery = { query: string; lang: "fr" | "en" | "es" | "mul"; tier: "exact-event" | "event" | "competition" | "entity-recent" | "entity"; depicts?: string };

export function buildQueries(analysis: PhotoAnalysis, entities: ResolvedEntity[]): PhotoQuery[] {
  const main = entities.find((entity) => normalizeWords(entity.mention) === normalizeWords(analysis.mainEntity ?? "")) ?? entities.find((entity) => entity.kind !== "place") ?? entities[0];
  const queries: PhotoQuery[] = [];
  const push = (query: string, lang: PhotoQuery["lang"], tier: PhotoQuery["tier"], depicts?: string) => {
    const value = query.replace(/\s+/g, " ").trim();
    if (value.length > 2 && !queries.some((item) => item.query.toLowerCase() === value.toLowerCase())) queries.push({ query: value, lang, tier, depicts });
  };
  if (!main) {
    // Aucune entité résolue : seulement le sujet exact du titre (jamais la rubrique seule).
    if (analysis.mainEntity) push(`${analysis.mainEntity} ${analysis.year}`, "fr", "entity-recent");
    return queries;
  }
  const en = main.labels.en ?? main.title;
  const fr = main.labels.fr ?? main.title;
  const es = main.labels.es;
  const opponent = entities.find((entity) => entity !== main && analysis.opponents.some((name) => normalizeWords(name) === normalizeWords(entity.mention)));
  const competitionEn = COMPETITIONS.find(([, label]) => label === analysis.competition)?.[2];
  const year = analysis.year;
  const date = analysis.eventDate;
  const verbEn = analysis.eventWords.find((word) => /^[a-z ]+$/.test(word) && ["celebration", "celebrating", "match", "summit", "speech", "launch", "concert", "election", "presentation", "trial"].includes(word));
  // Niveau 1 : l'événement exact (deux équipes, date).
  if (opponent) {
    push(`haswbstatement:P180=${main.qid} haswbstatement:P180=${opponent.qid}`, "mul", "exact-event", main.qid);
    push(`${en} ${opponent.labels.en ?? opponent.title} ${date}`, "en", "exact-event");
    push(`${en} vs ${opponent.labels.en ?? opponent.title} ${year}`, "en", "exact-event");
    if (es && opponent.labels.es) push(`${es} ${opponent.labels.es} partido ${year}`, "es", "exact-event");
    push(`${fr} ${opponent.labels.fr ?? opponent.title} ${year}`, "fr", "exact-event");
  }
  // Niveau 2 : l'événement (célébration, compétition de l'année).
  if (verbEn) push(`${en} ${verbEn} ${competitionEn ?? ""} ${year}`, "en", "event");
  if (competitionEn) push(`${en} ${competitionEn} ${year}`, "en", "competition");
  if (competitionEn && es) push(`${es} ${analysis.competition} ${year}`, "es", "competition");
  // Niveau 3 : l'entité, photos récentes (« depicts » d'abord).
  push(`haswbstatement:P180=${main.qid} ${year}`, "mul", "entity-recent", main.qid);
  push(`haswbstatement:P180=${main.qid} ${year - 1}`, "mul", "entity-recent", main.qid);
  push(`${en} ${year}`, "en", "entity-recent");
  if (es && es !== en) push(`${es} ${year}`, "es", "entity-recent");
  if (fr !== en) push(`${fr} ${year}`, "fr", "entity-recent");
  // Niveau 4 : l'entité sans date (photo d'illustration, datée à l'affichage).
  push(`haswbstatement:P180=${main.qid}`, "mul", "entity", main.qid);
  return queries;
}

/* ------------------------------------------------------------------ */
/* 4. Notation                                                          */
/* ------------------------------------------------------------------ */

export type PhotoCandidate = ImageCandidate & {
  description?: string;
  categories?: string[];
  takenAt?: string | null;
  depicts?: string[];
  query?: string;
  queryTier?: PhotoQuery["tier"];
};

export type PhotoScore = {
  eligible: boolean;
  total: number;
  breakdown: Record<string, number>;
  reasons: string[];
  rejected?: string;
  archive: boolean;
  /** Mention affichée avec la photo (« Photo d'archive (2019) », « Photo d'illustration »). */
  label: string | null;
  photoYear: number | null;
};

export const NOT_A_PHOTO = /\b(logo|logos|icon|map|maps|carte|locator|flag|flags|drapeau|coat of arms|blason|diagram|chart|graph|infographic|drawing|dessin|illustration|painting|peinture|cartoon|caricature|poster|affiche|screenshot|capture d.?[ée]cran|render|rendering|3d model|ai[- ]generated|generated by ai|created with ai|midjourney|stable diffusion|dall-?e|statue|wax figure|mus[ée]e grévin|madame tussauds|cosplay|lookalike|sosie|signature)\b/i;
const OFFICIAL_AUTHORS = /\b(kremlin|president of|presidencia|casa rosada|elys[ée]e|gouvernement|government|ministry|minist[èe]re|ministerio|parliament|parlement|european (?:parliament|commission|council)|white house|u\.s\. (?:army|navy|air force|department)|nasa|esa\b|united nations|nations unies|nato|otan|federa(?:tion|ción)|afa\b|fifa|uefa|ioc|cio\b|bundesregierung|senado|senat|assembl[ée]e nationale|agencia brasil|palácio do planalto|official|officiel)\b/i;
const QUALITY_CATEGORIES = /\b(quality images|featured pictures|valued images|images de qualit[ée])\b/i;

function haystackOf(candidate: PhotoCandidate) {
  let page = candidate.sourcePageUrl ?? "";
  try { page = decodeURIComponent(page); } catch { /* already decoded */ }
  return ` ${normalizeWords([candidate.title, candidate.description ?? "", (candidate.categories ?? []).join(" "), page.replace(/.*\/(?:File|Fichier):/i, "")].join(" "))} `;
}

function mentions(haystack: string, label: string | undefined | null) {
  if (!label) return false;
  const words = normalizeWords(label.replace(/\s*\([^)]*\)\s*$/, "")).split(" ").filter((word) => word.length > 1 && !["de", "du", "des", "la", "le", "les", "of", "the", "del", "y"].includes(word));
  return words.length > 0 && words.every((word) => haystack.includes(` ${word} `));
}

/** Année de prise de vue : métadonnée EXIF, sinon une année citée par le fichier ou ses catégories. */
export function photoYearOf(candidate: Pick<PhotoCandidate, "takenAt" | "title" | "categories" | "description">): number | null {
  const taken = candidate.takenAt?.match(/\b(19|20)\d{2}\b/)?.[0];
  if (taken) return Number(taken);
  const years = `${candidate.title} ${(candidate.categories ?? []).join(" ")}`.match(/\b(19[5-9]\d|20[0-4]\d)\b/g);
  return years?.length ? Math.max(...years.map(Number)) : null;
}

function daysBetween(a: string, b: string) {
  const left = Date.parse(a); const right = Date.parse(b);
  return Number.isFinite(left) && Number.isFinite(right) ? Math.abs(left - right) / 86_400_000 : Infinity;
}

export function scorePhoto(candidate: PhotoCandidate, analysis: PhotoAnalysis, entities: ResolvedEntity[]): PhotoScore {
  const empty = { entity: 0, event: 0, freshness: 0, quality: 0, source: 0, framing: 0 };
  const reject = (reason: string): PhotoScore => ({ eligible: false, total: 0, breakdown: empty, reasons: [reason], rejected: reason, archive: false, label: null, photoYear: null });
  // Prérequis : droits de réutilisation vérifiés (licence, URL de licence, auteur, page source).
  if (!hasReusableLicense(candidate)) return reject("DROITS_NON_VERIFIES");
  if (!isUsablePhoto(candidate, true)) return reject("PAS_UNE_PHOTO_EXPLOITABLE");
  const haystack = haystackOf(candidate);
  if (NOT_A_PHOTO.test(haystack) || NOT_A_PHOTO.test(`${candidate.title} ${candidate.description ?? ""}`)) return reject("ILLUSTRATION_OU_IMAGE_NON_DOCUMENTAIRE");
  const reasons: string[] = [];
  const main = entities.find((entity) => normalizeWords(entity.mention) === normalizeWords(analysis.mainEntity ?? "")) ?? entities.find((entity) => entity.kind !== "place") ?? entities[0];
  const depicts = new Set(candidate.depicts ?? []);
  const labelsOf = (entity: ResolvedEntity | undefined) => entity ? [entity.title, entity.labels.fr, entity.labels.en, entity.labels.es, entity.mention] : [analysis.mainEntity];

  // Un lieu cité n'est jamais le sujet : la photo d'une ville n'illustre pas ce qui s'y passe,
  // sauf prise le jour même et légendée comme l'événement.
  if (main?.kind === "place") {
    const sameDay = candidate.takenAt ? daysBetween(candidate.takenAt.slice(0, 10), analysis.eventDate) <= 2 : false;
    if (!sameDay || !analysis.eventWords.some((word) => haystack.includes(` ${normalizeWords(word)} `))) return reject("LIEU_SANS_RAPPORT_DIRECT");
  }

  // Entité principale (30).
  let entity = 0;
  if (main && depicts.has(main.qid)) { entity = 30; reasons.push(`représente ${main.title} (Wikidata ${main.qid})`); }
  else if (labelsOf(main).some((label) => mentions(haystack, label))) { entity = 30; reasons.push(`cite ${main?.title ?? analysis.mainEntity}`); }
  else if (entities.some((other) => other !== main && other.kind !== "place" && (depicts.has(other.qid) || labelsOf(other).some((label) => mentions(haystack, label))))) { entity = 12; reasons.push("entité secondaire seulement"); }
  if (!entity) return reject("ENTITE_PRINCIPALE_ABSENTE");

  // Événement (25).
  const photoYear = photoYearOf(candidate);
  const exactDay = candidate.takenAt ? daysBetween(candidate.takenAt.slice(0, 10), analysis.eventDate) <= 2 : false;
  const opponent = entities.find((other) => other !== main && analysis.opponents.some((name) => normalizeWords(name) === normalizeWords(other.mention)));
  const opponentShown = opponent ? depicts.has(opponent.qid) || labelsOf(opponent).some((label) => mentions(haystack, label)) : false;
  const competitionEn = COMPETITIONS.find(([, label]) => label === analysis.competition)?.[2];
  const competitionShown = Boolean(analysis.competition && (mentions(haystack, analysis.competition) || mentions(haystack, competitionEn)));
  const eventShown = analysis.eventWords.some((word) => haystack.includes(` ${normalizeWords(word)} `));
  let event = 0;
  if (opponentShown && (exactDay || photoYear === analysis.year)) { event = 25; reasons.push("photo du match"); }
  else if (exactDay) { event = 22; reasons.push("prise le jour de l'événement"); }
  else if (opponentShown) { event = 16; reasons.push("même affiche, autre date"); }
  else if (competitionShown && photoYear === analysis.year) { event = 18; reasons.push("même compétition, même année"); }
  else if (competitionShown || eventShown) { event = 12; reasons.push("même type d'événement"); }
  else if (["person", "organization", "product", "topic"].includes(analysis.subjectKind)) {
    // Article centré sur une personne, une entreprise ou un produit : sa photo
    // illustre légitimement l'actualité (portrait, siège, modèle exact).
    event = analysis.subjectKind === "product" ? 15 : 12;
    reasons.push("sujet de l'article");
  }

  // Fraîcheur (20).
  const age = photoYear === null ? null : analysis.year - photoYear;
  const days = candidate.takenAt ? daysBetween(candidate.takenAt.slice(0, 10), analysis.eventDate) : Infinity;
  let freshness = days <= 7 ? 20 : days <= 90 ? 17 : age === null ? 5 : age <= 0 ? 15 : age <= 1 ? 13 : age <= 2 ? 11 : age <= 4 ? 8 : age <= 7 ? 5 : 1;
  // Hommage, décès, rétrospective : la date importe peu, la mention « Photo d'archive (année) » est obligatoire.
  if (analysis.retrospective && photoYear !== null) { freshness = Math.max(freshness, 15); reasons.push("archive adaptée (rétrospective)"); }

  // Qualité (10), source (10), cadrage (5).
  const quality = candidate.width >= 2400 && candidate.height >= 1350 ? 10 : candidate.width >= 1600 && candidate.height >= 900 ? 8 : 6;
  let source = candidate.provider === "wikimedia-commons" ? 8 : candidate.provider === "article-source" ? 8 : 6;
  if (OFFICIAL_AUTHORS.test(`${candidate.creator ?? ""} ${candidate.credit ?? ""}`)) { source += 2; reasons.push("source officielle"); }
  else if (QUALITY_CATEGORIES.test((candidate.categories ?? []).join(" "))) source += 2;
  const ratio = candidate.width && candidate.height ? candidate.width / candidate.height : 0;
  const framing = ratio >= 1.3 && ratio <= 1.9 ? 5 : ratio >= 1.1 && ratio <= 2.4 ? 4 : 2;

  const breakdown = { entity, event, freshness, quality, source: Math.min(10, source), framing };
  const total = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  // Photo d'un autre moment que l'actualité : jamais présentée comme celle de l'événement.
  const archive = !(exactDay || days <= 7);
  const label = archive ? (photoYear ? `Photo d'archive (${photoYear})` : "Photo d'illustration") : null;
  if (total < PHOTO_MIN_SCORE) return { eligible: false, total, breakdown, reasons, rejected: `SCORE_INSUFFISANT_${total}`, archive, label, photoYear };
  return { eligible: true, total, breakdown, reasons, archive, label, photoYear };
}

/* ------------------------------------------------------------------ */
/* Réseau                                                               */
/* ------------------------------------------------------------------ */

export type Fetcher = (url: string) => Promise<unknown>;

/**
 * MediaWiki signale une surcharge avec un code HTTP 200 (« cirrussearch-too-busy-error »).
 * Sans ce contrôle, une panne passait pour « aucune photo ».
 */
export function mediaWikiError(data: unknown): string | null {
  const code = (data as { error?: { code?: unknown } } | null)?.error?.code;
  return typeof code === "string" ? code : null;
}

/** Appel JSON avec reprises espacées sur surcharge (429, 503, recherche occupée). `spend` compte chaque envoi. */
export async function fetchCatalogue(url: string, spend: () => void, options: { attempts?: number; sleep?: (ms: number) => Promise<void> } = {}): Promise<unknown> {
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const attempts = options.attempts ?? 3;
  const host = new URL(url).hostname;
  for (let attempt = 1; ; attempt++) {
    spend();
    const response = await fetch(url, { headers: { accept: "application/json", "user-agent": USER_AGENT }, signal: AbortSignal.timeout(12_000) });
    let failure: string;
    let wait = 1000 * 2 ** (attempt - 1);
    if (response.ok) {
      const data = await response.json();
      const code = mediaWikiError(data);
      if (!code) return data;
      failure = `HTTP_503:${host} ${code}`;
      if (!/busy|ratelimited|maxlag|readonly|timeout/.test(code)) throw new Error(failure);
    } else {
      failure = `HTTP_${response.status}:${host}`;
      if (response.status !== 429 && response.status < 500) throw new Error(failure);
      const after = Number(response.headers.get("retry-after") ?? "0");
      if (after > 8) throw new Error(failure);
      wait = Math.max(wait, after * 1000);
    }
    if (attempt >= attempts) throw new Error(failure);
    await sleep(wait);
  }
}

/** Fetcher par défaut : User-Agent identifié, une seule reprise après un 429 bref. */
export function defaultFetcher(budget: { left: number } = { left: 12 }): Fetcher {
  return async (url: string) => {
    return fetchCatalogue(url, () => { if (budget.left <= 0) throw new Error("PHOTO_ENGINE_BUDGET"); budget.left--; });
  };
}

type WikiSearch = { query?: { pages?: Record<string, { title?: string; index?: number; description?: string; pageprops?: { wikibase_item?: string; disambiguation?: string } }> } };
type WikidataEntities = { entities?: Record<string, { labels?: Record<string, { value: string }>; claims?: Record<string, Array<{ mainsnak?: { datavalue?: { value?: { id?: string } } } }>> }> };

/** Mots vides : « Des maires » ne désigne pas « Organisation des Nations unies ». */
const MENTION_STOP_WORDS = new Set("un une des les la le de du et en au aux ce ces cette sur pour par avec dans deux trois quatre cinq six sept huit neuf dix the of and".split(" "));

/** Entités du titre résolues sur Wikipédia (fr) et Wikidata, au plus 3, en 2 à 4 requêtes. */
export async function resolveEntities(analysis: PhotoAnalysis, article: ArticleForPhoto, fetcher: Fetcher): Promise<ResolvedEntity[]> {
  const wanted = [...new Set([analysis.mainEntity, ...analysis.opponents, ...analysis.entities].filter((value): value is string => Boolean(value)))].slice(0, 3);
  const found: Array<Omit<ResolvedEntity, "labels" | "kind"> & { order: number }> = [];
  const text = normalizeWords(`${article.title} ${article.excerpt ?? ""} ${(article.content ?? "").slice(0, 1400)}`);
  for (const [order, mention] of wanted.entries()) {
    const url = new URL("https://fr.wikipedia.org/w/api.php");
    // Équipe d'un article de sport : « Rennes » → club, « Argentine » → sélection.
    const team = analysis.sport && (analysis.subjectKind === "match" || analysis.subjectKind === "event" || analysis.opponents.length > 0) && !/\s/.test(mention.trim()) ? ` ${analysis.sport}` : "";
    // « Carrefour » dans « Haïti : la commune de Carrefour… » : la commune, pas l'enseigne.
    const hint = team || (analysis.context && mention === analysis.mainEntity && !/\s/.test(mention.trim()) ? ` ${analysis.context}` : "");
    url.search = new URLSearchParams({ action: "query", generator: "search", gsrsearch: `${mention}${hint}`, gsrlimit: "3", prop: "pageprops|description", ppprop: "wikibase_item|disambiguation", redirects: "1", format: "json", origin: "*" }).toString();
    let data: WikiSearch;
    try { data = await fetcher(url.toString()) as WikiSearch; } catch (error) { if (/429|BUDGET/.test(String(error))) throw error; continue; }
    const hits = Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    for (const hit of hits) {
      const qid = hit.pageprops?.wikibase_item;
      if (!hit.title || !qid || hit.pageprops?.disambiguation !== undefined) continue;
      if (!isNamedEntityDescription(hit.description)) continue;
      // La page doit correspondre à la mention : tous ses mots significatifs dans l'article, ou la mention entière dans son titre.
      const pageWords = normalizeWords(hit.title.replace(/\s*\([^)]*\)\s*$/, "")).split(" ").filter((word) => word.length > 2);
      const mentionWords = normalizeWords(mention).split(" ").filter((word) => word.length > 1 && !MENTION_STOP_WORDS.has(word));
      if (!mentionWords.length) continue;
      const pageInArticle = pageWords.length > 0 && pageWords.every((word) => ` ${text} `.includes(` ${word} `));
      // Un seul mot ne suffit que s'il est tout le titre ou le nom de famille d'une personne :
      // « Trois » n'est pas « Trois-Rivières », « Starship » n'est pas « Starship Troopers ».
      const fullPageWords = normalizeWords(hit.title.replace(/\s*\([^)]*\)\s*$/, "")).split(" ");
      const mentionInPage = mentionWords.every((word) => fullPageWords.includes(word)) && (mentionWords.length > 1 || fullPageWords.length === 1
        || (fullPageWords[fullPageWords.length - 1] === mentionWords[0] && /\b(?:ne|nee|homme|femme)\b/.test(normalizeWords(hit.description ?? ""))));
      // Et au moins un mot significatif commun avec la mention : « Débranchez CNews » ne doit pas
      // se résoudre en « Organisation des Nations unies » parce que l'ONU est citée ailleurs.
      const pageWordSet = new Set(normalizeWords(hit.title).split(" "));
      const sharesWord = mentionWords.some((word) => word.length > 3 && pageWordSet.has(word));
      if (!mentionInPage && !(pageInArticle && sharesWord)) continue;
      if (!found.some((item) => item.qid === qid)) found.push({ mention, qid, title: hit.title, description: hit.description ?? "", order });
      break;
    }
  }
  if (!found.length) return [];
  const url = new URL("https://www.wikidata.org/w/api.php");
  url.search = new URLSearchParams({ action: "wbgetentities", ids: found.map((item) => item.qid).join("|"), props: "labels|claims", languages: "fr|en|es", format: "json", origin: "*" }).toString();
  let data: WikidataEntities = {};
  try { data = await fetcher(url.toString()) as WikidataEntities; } catch (error) { if (/429|BUDGET/.test(String(error))) throw error; }
  return found.map((item) => {
    const entity = data.entities?.[item.qid];
    const instanceOf = (entity?.claims?.P31 ?? []).map((claim) => claim.mainsnak?.datavalue?.value?.id).filter((id): id is string => Boolean(id));
    return {
      mention: item.mention, qid: item.qid, title: item.title, description: item.description,
      labels: { fr: entity?.labels?.fr?.value ?? item.title, en: entity?.labels?.en?.value, es: entity?.labels?.es?.value },
      kind: entityKind(instanceOf, item.description),
    };
  });
}

type CommonsPage = { title?: string; index?: number; imageinfo?: Array<{ thumburl?: string; url?: string; width?: number; height?: number; mime?: string; descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }> };

function strip(value?: string, max = 300) {
  return (value ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export function licenseText(license: string): string {
  const value = license.trim();
  if (/^cc0/i.test(value)) return "CC0";
  if (/^(pdm|public domain|domaine public)/i.test(value)) return "Domaine public";
  const match = value.toLowerCase().replace(/^cc[-\s]?/, "").match(/^(by(?:-sa)?)(?:[-\s]?([1-4]\.0|2\.5))?/);
  return match ? `CC ${match[1].toUpperCase()}${match[2] ? ` ${match[2]}` : ""}` : value;
}

/** Fiches Commons (photo, auteur, licence, date, description, catégories) d'une recherche. */
export function commonsCandidates(data: { query?: { pages?: Record<string, CommonsPage> } }, query: PhotoQuery): PhotoCandidate[] {
  return Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).flatMap((page, index): PhotoCandidate[] => {
    const info = page.imageinfo?.[0];
    const imageUrl = info?.thumburl ?? info?.url;
    if (!imageUrl || !info?.width || !info?.height || !/^https:\/\//.test(imageUrl)) return [];
    if (info.mime && !/jpe?g|webp/i.test(info.mime)) return [];
    const meta = info.extmetadata ?? {};
    const artist = strip(meta.Artist?.value, 120);
    const license = strip(meta.LicenseShortName?.value, 60);
    const licenseUrl = strip(meta.LicenseUrl?.value, 200).replace(/^http:/, "https:").replace(/^\/\//, "https://");
    const sourcePageUrl = info.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent((page.title ?? "").replace(/ /g, "_"))}`;
    const normalizedLicense = license.toLowerCase().replace(/\s+/g, "-");
    const fileName = (page.title ?? "").replace(/^(File|Fichier):/i, "").replace(/\.[a-z0-9]+$/i, "");
    const taken = strip(meta.DateTimeOriginal?.value, 40);
    return [{
      title: fileName, imageUrl, thumbnailUrl: info.url ?? imageUrl, sourcePageUrl, sourceDomain: "commons.wikimedia.org", sourceName: "Wikimedia Commons",
      width: Number(info.width), height: Number(info.height), provider: "wikimedia-commons", providerPosition: index + 1,
      creator: artist || undefined, license: normalizedLicense, licenseUrl,
      copyrightNotice: [normalizedLicense, licenseUrl, sourcePageUrl].filter(Boolean).join(" | "),
      // Crédit authentique : auteur et licence tels que publiés par Commons (jamais supposés).
      credit: artist ? `${artist} / Wikimedia Commons (${licenseText(license)})` : `Wikimedia Commons (${licenseText(license)})`,
      description: strip(meta.ImageDescription?.value, 400),
      categories: strip(meta.Categories?.value, 1200).split("|").map((value) => value.trim()).filter(Boolean),
      takenAt: /\b(19|20)\d{2}\b/.test(taken) ? taken.replace(/^(\d{4}):(\d{2}):(\d{2})/, "$1-$2-$3") : null,
      depicts: query.depicts ? [query.depicts] : [],
      query: query.query, queryTier: query.tier,
    }];
  });
}

export async function searchCommons(query: PhotoQuery, fetcher: Fetcher, options: { newest?: boolean; limit?: number } = {}): Promise<PhotoCandidate[]> {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query", generator: "search", gsrsearch: `${query.query} filetype:bitmap`, gsrnamespace: "6", gsrlimit: String(options.limit ?? 12), ...(options.newest ? { gsrsort: "create_timestamp_desc" } : {}),
    prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl|DateTimeOriginal|ImageDescription|Categories",
    iiurlwidth: "2000", format: "json", origin: "*",
  }).toString();
  return commonsCandidates(await fetcher(url.toString()) as { query?: { pages?: Record<string, CommonsPage> } }, query);
}

/**
 * Photos rangées dans la catégorie Commons d'une entité Wikidata (P373), plus récentes d'abord.
 * Lecture directe de la base : fonctionne même quand le moteur de recherche de Commons est saturé.
 */
export async function commonsCategoryPhotos(qid: string, query: PhotoQuery, fetcher: Fetcher): Promise<PhotoCandidate[]> {
  const claims = new URL("https://www.wikidata.org/w/api.php");
  claims.search = new URLSearchParams({ action: "wbgetclaims", entity: qid, property: "P373", format: "json", origin: "*" }).toString();
  const data = await fetcher(claims.toString()) as { claims?: { P373?: Array<{ mainsnak?: { datavalue?: { value?: string } } }> } };
  const category = data.claims?.P373?.[0]?.mainsnak?.datavalue?.value;
  if (!category) return [];
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query", generator: "categorymembers", gcmtitle: `Category:${category}`, gcmtype: "file", gcmsort: "timestamp", gcmdir: "desc", gcmlimit: "30",
    prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl|DateTimeOriginal|ImageDescription|Categories",
    iiurlwidth: "2000", format: "json", origin: "*",
  }).toString();
  return commonsCandidates(await fetcher(url.toString()) as { query?: { pages?: Record<string, CommonsPage> } }, query);
}

type OpenverseImage = { title?: string; url?: string; width?: number; height?: number; creator?: string | null; license?: string; license_version?: string; license_url?: string; foreign_landing_url?: string; source?: string; provider?: string; tags?: Array<{ name?: string }> | null; filetype?: string | null; mature?: boolean };

/**
 * Openverse (priorité 3, relais de Commons) : Flickr et autres collections sous licence libre.
 * Seules les licences autorisant l'usage commercial et la modification sont demandées ;
 * auteur, licence et page source sont repris tels quels (vérifiés ensuite par hasReusableLicense).
 * Sans date de prise de vue publiée, la fraîcheur reste minimale : la note l'écarte souvent.
 */
export function openverseCandidates(data: { results?: OpenverseImage[] }, query: PhotoQuery): PhotoCandidate[] {
  return (data.results ?? []).flatMap((item, index): PhotoCandidate[] => {
    if (!item.url || !/^https:\/\//.test(item.url) || !item.width || !item.height || item.mature) return [];
    if (item.filetype && !/jpe?g|webp/i.test(item.filetype)) return [];
    const sourcePageUrl = item.foreign_landing_url ?? "";
    if (!/^https:\/\//.test(sourcePageUrl)) return [];
    const license = `${(item.license ?? "").toLowerCase()}${item.license_version ? `-${item.license_version}` : ""}`.replace(/^(by|by-sa)-/, "cc-$1-");
    const licenseUrl = (item.license_url ?? "").replace(/^http:/, "https:");
    const creator = strip(item.creator ?? "", 120);
    const collection = item.source === "flickr" ? "Flickr" : item.source === "wikimedia" ? "Wikimedia Commons" : (item.source ?? "Openverse");
    const title = strip(item.title, 200);
    return [{
      title, imageUrl: item.url, thumbnailUrl: item.url, sourcePageUrl, sourceDomain: (() => { try { return new URL(sourcePageUrl).hostname; } catch { return "api.openverse.org"; } })(), sourceName: collection,
      width: Number(item.width), height: Number(item.height), provider: "openverse", providerPosition: index + 1,
      creator: creator || undefined, license, licenseUrl,
      copyrightNotice: [license, licenseUrl, sourcePageUrl].filter(Boolean).join(" | "),
      credit: creator ? `${creator} / ${collection} (${licenseText(license)})` : `${collection} (${licenseText(license)})`,
      description: "",
      categories: (item.tags ?? []).map((tag) => strip(tag.name, 60)).filter(Boolean).slice(0, 30),
      takenAt: null,
      depicts: [],
      query: query.query, queryTier: query.tier,
    }];
  });
}

export async function searchOpenverse(query: PhotoQuery, fetcher: Fetcher): Promise<PhotoCandidate[]> {
  const url = new URL("https://api.openverse.org/v1/images/");
  url.search = new URLSearchParams({ q: query.query, license_type: "commercial,modification", page_size: "12", mature: "false", category: "photograph" }).toString();
  return openverseCandidates(await fetcher(url.toString()) as { results?: OpenverseImage[] }, query);
}

export type RankedPhoto = { candidate: PhotoCandidate; score: PhotoScore };
export type EngineResult = {
  analysis: PhotoAnalysis;
  entities: ResolvedEntity[];
  queries: PhotoQuery[];
  ranked: RankedPhoto[];
  rejectedCount: Record<string, number>;
  trace: string[];
};

/**
 * Cascade complète pour un article : entités, requêtes, Commons, notation.
 * S'arrête dès qu'une requête fournit une photo notée au moins 85 (ou après
 * `maxQueries` requêtes) pour limiter les appels.
 */
export async function findScoredPhotos(article: ArticleForPhoto, fetcher: Fetcher, options: { maxQueries?: number; excludeUrls?: Set<string>; openverse?: boolean; openverseQueries?: number } = {}): Promise<EngineResult> {
  const analysis = analyzeArticle(article);
  const trace: string[] = [];
  const entities = await resolveEntities(analysis, article, fetcher);
  trace.push(`entités: ${entities.map((entity) => `${entity.title} (${entity.qid}, ${entity.kind})`).join(", ") || "aucune"}`);
  const queries = buildQueries(analysis, entities);
  const ranked: RankedPhoto[] = [];
  const rejectedCount: Record<string, number> = {};
  const seen = new Set<string>();
  for (const query of queries.slice(0, options.maxQueries ?? 5)) {
    let candidates: PhotoCandidate[] = [];
    try { candidates = await searchCommons(query, fetcher); }
    catch (error) {
      trace.push(`commons KO « ${query.query} »: ${String(error).slice(0, 60)}`);
      if (/429|BUDGET/.test(String(error))) break;
      continue;
    }
    let kept = 0;
    for (const candidate of candidates) {
      if (seen.has(candidate.imageUrl) || options.excludeUrls?.has(candidate.imageUrl)) continue;
      seen.add(candidate.imageUrl);
      const score = scorePhoto(candidate, analysis, entities);
      if (score.eligible) { ranked.push({ candidate, score }); kept++; }
      else { const key = (score.rejected ?? "").replace(/_\d+$/, ""); rejectedCount[key] = (rejectedCount[key] ?? 0) + 1; }
    }
    trace.push(`« ${query.query} » (${query.tier}) : ${candidates.length} résultats, ${kept} ≥ ${PHOTO_MIN_SCORE}`);
    if (ranked.some((item) => item.score.total >= 85)) break;
  }
  // Relais Openverse (Flickr, collections libres) : seulement si Commons n'a rien donné de conforme.
  if (!ranked.length && options.openverse !== false) {
    const textQueries = queries.filter((query) => !query.depicts).slice(0, options.openverseQueries ?? 2);
    for (const query of textQueries) {
      let candidates: PhotoCandidate[] = [];
      try { candidates = await searchOpenverse(query, fetcher); }
      catch (error) { trace.push(`openverse KO « ${query.query} »: ${String(error).slice(0, 60)}`); if (/429|BUDGET/.test(String(error))) break; continue; }
      let kept = 0;
      for (const candidate of candidates) {
        if (seen.has(candidate.imageUrl) || options.excludeUrls?.has(candidate.imageUrl)) continue;
        seen.add(candidate.imageUrl);
        const score = scorePhoto(candidate, analysis, entities);
        if (score.eligible) { ranked.push({ candidate, score }); kept++; }
        else { const key = (score.rejected ?? "").replace(/_\d+$/, ""); rejectedCount[key] = (rejectedCount[key] ?? 0) + 1; }
      }
      trace.push(`openverse « ${query.query} » : ${candidates.length} résultats, ${kept} ≥ ${PHOTO_MIN_SCORE}`);
      if (kept) break;
    }
  }
  ranked.sort((a, b) => b.score.total - a.score.total || a.candidate.providerPosition - b.candidate.providerPosition);
  return { analysis, entities, queries, ranked, rejectedCount, trace };
}
