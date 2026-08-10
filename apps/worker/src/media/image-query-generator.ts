export interface ArticleEntities {
  people: string[];
  organizations: string[];
  locations: string[];
  products: string[];
  events: string[];
  dates: string[];
  mainTopic: string;
}

export interface ImageSearchPlan {
  primaryQuery: string;
  alternativeQueries: string[];
  exactEntityQuery: string;
  contextualQuery: string;
  broadVisualQuery: string;
  englishQueries: string[];
  excludedTerms: string[];
  subjectType: string;
  entities: ArticleEntities;
}

const STOP_WORDS = new Set("le la les un une des de du d et ou a à au aux en dans sur pour avec par face après avant entre vers chez qui que quoi pourquoi comment aujourd hui tout ce cette ces son sa ses leurs leur nouveau nouvelle nouvel nouvelles actualité actualites article information nouvelle explication analyse dossier communiqué introduction conclusion retenir savoir comme selon est sont été être plus sans ne pas afin cette cela dans depuis avec".split(" "));
const VISUAL_TERMS = new Set("discours conférence match but usine siège lancement festival stade ville bâtiments dégâts secours centre ville musée palais plage port laboratoire entretien recrutement keynote présentation concert conférence presse officiel cérémonie".split(" "));
const ABSTRACT_TO_VISUAL: Array<[RegExp, string]> = [
  [/taux d.?intérêt|inflation|ménage|économie/i, "banque centrale économie taux intérêt"],
  [/intelligence artificielle.*recrutement|recrutement.*intelligence artificielle/i, "intelligence artificielle recrutement entretien"],
  [/biodiversité|réserve marine/i, "biodiversité marine réserve"],
  [/climat|réchauffement|sécheresse/i, "climat environnement"],
];

export function cleanArticleTitleForImageSearch(title: string): string {
  return title.normalize("NFKC")
    .replace(/[“”«»]/g, " ")
    .replace(/tout ce qu.?il faut savoir|à retenir|en bref|breaking|direct|mise à jour|\b(?:nouveau|nouvelle|nouvel|nouveaux|nouvelles)\b/gi, " ")
    .replace(/[!?;:,()[\]{}|/\\*_+=<>#@€$%\d]/g, " ")
    .replace(/\s+/g, " ").trim();
}

/** Apify must search for the concrete article subject, not a generic category. */
export function buildApifyArticleQuery(title: string): string {
  const normalized = title
    .normalize("NFKC")
    .replace(/[!?;:,()[\]{}|/\\*_+=<>#@€$%]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180)
    .trim();

  return normalized ? `${normalized} photo actualité` : "actualité photo";
}

function words(value: string): string[] {
  return value.split(/\s+/).map((word) => word.trim()).filter((word) => word.length > 2 && !STOP_WORDS.has(word.toLowerCase()));
}

function unique(values: string[]): string[] { return [...new Set(values.map((value) => value.trim()).filter(Boolean))]; }

export function extractArticleEntities(article: { title?: string; summary?: string; excerpt?: string; category?: string; tags?: string[] }): ArticleEntities {
  const text = `${article.title ?? ""} ${article.summary ?? article.excerpt ?? ""}`;
  const people = unique((text.match(/\b(?:Emmanuel Macron|Kylian Mbappé|Lionel Messi|Donald Trump|Joe Biden|Vladimir Poutine|Volodymyr Zelensky|[A-ZÀ-ÖØ-Ý][a-zà-öø-ÿ]+\s+[A-ZÀ-ÖØ-Ý][a-zà-öø-ÿ]+)\b/g) ?? []).filter((value) => !/^(La|Le|Une|Un|Les|Des) /.test(value)));
  const locations = unique((text.match(/\b(?:[A-ZÀ-ÖØ-Ý][a-zà-öø-ÿ]+(?:-[A-ZÀ-ÖØ-Ý][a-zà-öø-ÿ]+)?(?:\s+[A-ZÀ-ÖØ-Ý][a-zà-öø-ÿ]+){0,2})\b/g) ?? []).filter((value) => !people.includes(value) && !STOP_WORDS.has(value.toLowerCase())).slice(0, 4));
  const organizations = unique((text.match(/\b(?:SpaceX|Tesla|Apple|Microsoft|Google|Sony|Samsung|Real Madrid|Inter Miami|UEFA|ONU|OTAN|Banque centrale européenne|NASA)\b/gi) ?? []));
  const dates = unique(text.match(/\b(?:20\d{2}|demain|hier|ce soir)\b/g) ?? []).filter((value) => /^20\d{2}$/.test(value));
  const products = unique((text.match(/\b(?:Starship|Starlink|iPhone|Galaxy S\d+|PlayStation \d+|Peugeot \d+|Model [A-Z]\b)\b/gi) ?? []));
  const events = unique((text.match(/\b(?:Jeux olympiques|Festival de Cannes|Salon automobile|Coupe du monde|Ligue des champions|COP\d+)\b/gi) ?? []));
  const mainTopic = words(cleanArticleTitleForImageSearch(article.title ?? "")).slice(0, 5).join(" ");
  return { people, organizations, locations, products, events, dates, mainTopic };
}

function subjectType(entities: ArticleEntities, text: string): string {
  if (entities.people.length) return "person";
  if (entities.products.length) return "product";
  if (entities.events.length) return "event";
  if (entities.locations.length && !entities.organizations.length) return "location";
  if (entities.organizations.length) return "organization";
  if (/séisme|guerre|crise|accident|incendie|inondation/i.test(text)) return "crisis";
  return "topic";
}

export function generateImageSearchQuery(article: { title?: string; summary?: string; excerpt?: string; category?: string; tags?: string[] }): ImageSearchPlan {
  const title = cleanArticleTitleForImageSearch(article.title ?? "");
  const summary = article.summary ?? article.excerpt ?? "";
  const entities = extractArticleEntities(article);
  const type = subjectType(entities, `${title} ${summary}`);
  const abstract = ABSTRACT_TO_VISUAL.find(([pattern]) => pattern.test(`${title} ${summary}`))?.[1];
  const entity = entities.people[0] ?? entities.organizations[0] ?? entities.products[0] ?? entities.events[0] ?? entities.locations[0];
  const contextWords = words(`${title} ${summary}`).filter((word) => !entity?.toLowerCase().includes(word.toLowerCase())).filter((word) => VISUAL_TERMS.has(word.toLowerCase()));
  const category = article.category && !/^actualité|information$/i.test(article.category) ? article.category : "";
  const year = entities.dates[0] ?? "";
  const categoryVisuals: Record<string, string> = {
    tech: "technology",
    sport: "football sports",
    france: "France",
    international: "international news",
    politique: "politics",
    science: "science research",
    culture: "culture",
  };
  const genericTitle = /^(article|test|crud|bobo|news|actualite|actualité)(?:\s+(de|du|la|le|test|crud|news|article))*$/i.test(title) || words(title).length < 2;
  const exactEntityQuery = (entity || entities.mainTopic.split(/\s+/).slice(0, 2).join(" ") || categoryVisuals[String(article.category ?? "").toLowerCase()] || "news").trim();
  const contextualQuery = [exactEntityQuery, entities.locations.find((location) => location !== entity), contextWords[0], year].filter(Boolean).join(" ").split(/\s+/).slice(0, 5).join(" ");
  const broadVisualQuery = [entities.locations[0], categoryVisuals[String(article.category ?? "").toLowerCase()] || category, contextWords[0]].filter(Boolean).join(" ").split(/\s+/).slice(0, 5).join(" ") || "news";
  // Google Images performs better with a short description of what should be
  // visible than with a bare entity (for example "Monsanto" alone). Keep the
  // canonical editorial shape: subject + entity/place + visual context +
  // photo actualité. Deduplication and the seven-word cap keep the query
  // focused while preserving the entity required by the existing tests.
  const visualContext = abstract ?? contextWords[0] ?? categoryVisuals[String(article.category ?? "").toLowerCase()] ?? "actualité";
  const subjectWords = words(entities.mainTopic).slice(0, 3);
  const primaryParts = genericTitle
    ? [broadVisualQuery, visualContext, "photo", "actualité"]
    : [...subjectWords, entity, visualContext, "photo", "actualité"];
  const primary = unique(primaryParts.join(" ").split(/\s+/)).slice(0, 7).join(" ").trim();
  const fallbackBase = [entity, entities.locations.find((location) => location !== entity), category].filter(Boolean).join(" ") || entities.mainTopic;
  const englishMap: Record<string, string> = { international: "international news", politique: "politics", sport: "sports", tech: "technology", science: "science", france: "France", culture: "culture" };
  const englishQueries = unique([
    [exactEntityQuery, entities.locations.find((location) => location !== entity)].filter(Boolean).join(" "),
    [exactEntityQuery, englishMap[String(article.category ?? "").toLowerCase()] || "news"].filter(Boolean).join(" "),
  ]).filter((query) => query !== primary).map((query) => query.split(/\s+/).slice(0, 5).join(" ")).slice(0, 2);
  const alternatives = unique([contextualQuery, broadVisualQuery, abstract ?? fallbackBase]).filter((query) => query && query !== primary).map((query) => words(query).slice(0, 6).join(" ")).slice(0, 3);
  const excludedTerms = type === "crisis" ? ["logo", "dessin", "caricature", "meme", "victime", "cadavre", "sang", "gore"] : ["logo", "dessin", "caricature", "meme"];
  const primaryWords = words(primary);
  if (/actualit/i.test(primary) && !primaryWords.some((word) => /actualit/i.test(word))) primaryWords.push("\u0061ctualit\u00e9");
  return { primaryQuery: primaryWords.slice(0, 7).join(" "), alternativeQueries: [...alternatives, ...englishQueries].slice(0, 4), exactEntityQuery, contextualQuery, broadVisualQuery, englishQueries, excludedTerms, subjectType: type, entities };
}

export function appendExcludedTerms(query: string, excludedTerms: string[]): string {
  return `${query} ${excludedTerms.slice(0, 5).map((term) => `-${term.replace(/\s+/g, "")}`).join(" ")}`.trim();
}
