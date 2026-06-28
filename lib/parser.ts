import { cleanArticleText, createCleanExcerpt, decodeHtmlEntities, stripHtml } from "@/lib/text";
import { buildImageQuery, getCategoryDefinition, inferEditorialMood, inferEditorialTopic } from "@/lib/editorial-taxonomy";
import { validateArticleCoherence } from "@/lib/editorial-validation";
import type { Article, NewsCategory } from "@/types/article";

function normalizeForMatch(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/* Each entry has weighted keywords: [keyword, weight]
   Higher weight = stronger signal for that category.
   Scoring: sum of weights for all matching keywords → highest score wins. */
const CATEGORY_RULES: { category: NewsCategory; rules: [string, number][] }[] = [
  {
    category: "Business",
    rules: [
      ["business", 10], ["bourse", 10], ["marche", 7], ["cac 40", 10], ["nasdaq", 10],
      ["wall street", 10], ["banque", 9], ["finance", 9], ["entreprise", 8], ["dirigeant", 8],
      ["resultats", 8], ["croissance", 7], ["inflation", 7], ["startup", 7], ["levee de fonds", 8],
      ["tesla", 7], ["lvmh", 9], ["airbus", 8], ["totalenergies", 8],
    ],
  },
  {
    category: "Crypto",
    rules: [
      ["bitcoin", 12], ["crypto", 12], ["cryptomonnaie", 12], ["blockchain", 11],
      ["ethereum", 11], ["stablecoin", 10], ["nft", 9], ["token", 8], ["binance", 10],
      ["coinbase", 10], ["actifs numeriques", 11],
    ],
  },
  {
    category: "Santé",
    rules: [
      ["sante", 11], ["medecine", 10], ["hopital", 10], ["medecin", 9], ["patient", 8],
      ["irm", 10], ["scanner", 8], ["vaccin", 11], ["vaccination", 10], ["epidemie", 10],
      ["pandemie", 10], ["covid", 9], ["cancer", 10], ["alzheimer", 10], ["diabete", 10],
      ["maladie", 8], ["chirurgie", 9],
    ],
  },
  {
    category: "Immobilier",
    rules: [
      ["immobilier", 12], ["logement", 11], ["maison", 8], ["appartement", 8], ["loyer", 9],
      ["proprietaire", 8], ["locataire", 8], ["construction", 7], ["architecture", 7],
      ["pret immobilier", 10], ["taux immobilier", 10],
    ],
  },
  {
    category: "Sport",
    rules: [
      ["football", 10], ["rugby", 10], ["tennis", 10], ["natation", 10], ["cyclisme", 10],
      ["athlétisme", 10], ["basket", 10], ["handball", 10], ["volley", 10], ["golf", 10],
      ["ski", 10], ["boxe", 10], ["mma", 10], ["f1", 10], ["formule 1", 10],
      ["ligue 1", 10], ["ligue des champions", 10], ["coupe du monde", 10], ["jeux olympiques", 10],
      ["jo 2024", 10], ["jo 2028", 10], ["psg", 10], ["om", 8], ["équipe de france", 10],
      ["marchand", 8], ["mbappé", 10], ["nadal", 10], ["djokovic", 10], ["federer", 10],
      ["transfert", 7], ["mercato", 10], ["buteur", 10], ["entraîneur", 6],
      ["match", 5], ["victoire", 4], ["défaite", 4], ["champion", 5], ["titre sportif", 8],
      ["sport", 8], ["athlète", 8], ["sportif", 8], ["compétition", 5], ["tournoi", 7],
      ["classement", 4], ["podium", 8], ["médaille", 7], ["record du monde", 8],
    ],
  },
  {
    category: "Tech",
    rules: [
      ["intelligence artificielle", 10], ["ia générative", 10], ["chatgpt", 10], ["openai", 10],
      ["mistral", 10], ["anthropic", 10], ["gemini", 10], ["llm", 10],
      ["nvidia", 10], ["apple", 8], ["google", 7], ["microsoft", 8], ["meta", 7],
      ["samsung", 8], ["iphone", 10], ["android", 10], ["ipad", 10], ["mac", 6],
      ["tesla", 8], ["spacex", 8], ["amazon", 6],
      ["startup", 9], ["licorne", 9], ["levée de fonds", 8], ["serie a", 6], ["serie b", 6],
      ["cyber", 9], ["cyberattaque", 10], ["ransomware", 10], ["piratage", 9], ["données personnelles", 8],
      ["numérique", 7], ["algorithme", 8], ["logiciel", 7], ["cloud", 8], ["5g", 9], ["6g", 9],
      ["cryptomonnaie", 9], ["bitcoin", 9], ["blockchain", 9], ["nft", 9],
      ["robotique", 9], ["drone", 7], ["réalité virtuelle", 9], ["métavers", 9],
      ["tech", 8], ["technologie", 7], ["innovation technologique", 9],
    ],
  },
  {
    category: "Science",
    rules: [
      ["recherche scientifique", 10], ["étude scientifique", 10], ["découverte scientifique", 10],
      ["espace", 9], ["nasa", 10], ["esa", 10], ["james webb", 10], ["mars", 7], ["lune", 7],
      ["exoplanète", 10], ["trou noir", 10], ["astéroïde", 9],
      ["santé", 8], ["médecine", 9], ["hôpital", 7], ["médecin", 7], ["chirurgie", 9],
      ["vaccin", 10], ["vaccination", 10], ["épidémie", 9], ["pandémie", 9], ["covid", 9],
      ["cancer", 9], ["alzheimer", 9], ["diabète", 9], ["maladie", 7],
      ["climat", 8], ["réchauffement climatique", 10], ["co2", 8], ["giec", 10],
      ["biodiversité", 9], ["espèce menacée", 9], ["déforestation", 8],
      ["énergie renouvelable", 8], ["solaire", 7], ["hydrogène", 8], ["nucléaire", 7],
      ["physique", 8], ["chimie", 8], ["biologie", 8], ["génétique", 9], ["adn", 9],
      ["science", 8], ["scientifique", 7], ["laboratoire", 8], ["chercheur", 7],
    ],
  },
  {
    category: "Culture",
    rules: [
      ["cinéma", 10], ["film", 7], ["réalisateur", 9], ["acteur", 8], ["actrice", 8],
      ["césar", 9], ["oscar", 9], ["cannes", 10], ["festival de cannes", 10], ["palme d'or", 10],
      ["musique", 9], ["album", 7], ["concert", 8], ["chanson", 7], ["artiste", 6],
      ["festival", 7], ["coachella", 9], ["grammy", 9],
      ["livre", 8], ["roman", 8], ["auteur", 7], ["prix littéraire", 9], ["goncourt", 10],
      ["série", 7], ["netflix", 9], ["disney+", 9], ["amazon prime", 8], ["streaming", 7],
      ["art", 7], ["exposition", 8], ["musée", 9], ["louvre", 10], ["peintre", 9],
      ["théâtre", 9], ["opéra", 9], ["danse", 8], ["ballet", 9],
      ["mode", 8], ["fashion week", 10], ["défilé", 8], ["créateur", 7],
      ["patrimoine", 8], ["architecture", 7], ["culture", 8],
      ["jeux vidéo", 10], ["gaming", 9], ["playstation", 9], ["xbox", 9], ["nintendo", 9],
    ],
  },
  {
    category: "Politique",
    rules: [
      ["macron", 10], ["premier ministre", 10], ["gouvernement", 9], ["ministre", 8],
      ["assemblée nationale", 10], ["sénat", 10], ["parlement", 9], ["député", 9], ["sénateur", 9],
      ["élection", 10], ["vote", 8], ["scrutin", 9], ["referendum", 10], ["sondage", 7],
      ["parti politique", 9], ["rn", 8], ["lfi", 8], ["ps", 7], ["lr", 7], ["renaissance", 7],
      ["extrême droite", 9], ["extrême gauche", 9], ["gauche", 6], ["droite", 6],
      ["réforme", 7], ["loi", 6], ["décret", 8], ["constitution", 9],
      ["discours politique", 8], ["politique française", 9], ["vie politique", 8],
      ["présidentielle", 10], ["législatives", 10], ["municipales", 9], ["européennes", 9],
      ["politique", 9], ["élysée", 10], ["matignon", 10], ["bercy", 8],
    ],
  },
  {
    category: "International",
    rules: [
      ["ukraine", 10], ["russie", 9], ["poutine", 10], ["zelensky", 10], ["guerre", 8],
      ["gaza", 10], ["israël", 10], ["palestine", 10], ["hamas", 10], ["netanyahou", 10],
      ["liban", 9], ["iran", 9], ["syrie", 9], ["iraq", 9], ["yémen", 9],
      ["usa", 9], ["états-unis", 9], ["biden", 10], ["trump", 10], ["maison blanche", 10],
      ["chine", 9], ["xi jinping", 10], ["pékin", 8], ["taiwan", 10],
      ["allemagne", 7], ["royaume-uni", 8], ["italie", 7], ["espagne", 7],
      ["otan", 10], ["onu", 9], ["union européenne", 9], ["g7", 9], ["g20", 9],
      ["diplomatie", 9], ["accord international", 9], ["sanctions", 8],
      ["afrique", 8], ["asie", 7], ["moyen-orient", 9], ["proche-orient", 9],
      ["international", 9], ["mondial", 6], ["géopolitique", 9],
    ],
  },
  {
    category: "France",
    rules: [
      ["économie française", 10], ["croissance française", 10], ["pib", 8],
      ["inflation", 8], ["pouvoir d'achat", 9], ["chômage", 8], ["emploi", 7],
      ["smic", 9], ["retraite", 9], ["réforme des retraites", 10],
      ["banque de france", 10], ["cac 40", 10], ["bourse de paris", 10],
      ["impôt", 8], ["taxe", 7], ["budget", 7], ["déficit", 8], ["dette publique", 9],
      ["entreprise française", 9], ["industrie française", 9], ["pme", 8],
      ["logement", 8], ["immobilier", 8], ["loyer", 7],
      ["sncf", 9], ["ratp", 9], ["grève", 7], ["syndicat", 8],
      ["paris", 6], ["lyon", 7], ["marseille", 7], ["bordeaux", 7], ["toulouse", 7],
      ["île-de-france", 8], ["région", 6], ["département", 6], ["mairie", 7], ["préfet", 8],
      ["justice", 7], ["tribunal", 7], ["procès", 7], ["police", 6], ["gendarmerie", 7],
      ["société française", 8], ["vie quotidienne", 7], ["consommation", 6],
    ],
  },
];

/* Score-based classifier: sums keyword weights, returns category with highest score */
function categoryFor(title: string, description: string): NewsCategory {
  const text = normalizeForMatch(`${title} ${description}`);

  let bestCategory: NewsCategory = "France";
  let bestScore = 0;

  for (const { category, rules } of CATEGORY_RULES) {
    let score = 0;
    for (const [keyword, weight] of rules) {
      const kw = normalizeForMatch(keyword);
      if (text.includes(kw)) score += weight;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = category;
    }
  }

  return bestCategory;
}

const knownSources = new Set(["Le Monde", "Le Figaro", "Les Échos", "Franceinfo", "AFP", "Reuters", "BFMTV", "Libération"]);

const fallbackImages: Record<NewsCategory, string> = {
  France:        "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80",
  International: "https://images.unsplash.com/photo-1521295121783-8a321d551ad2?auto=format&fit=crop&w=1200&q=80",
  Business:      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
  Politique:     "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1200&q=80",
  Tech:          "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
  Crypto:        "https://images.unsplash.com/photo-1621761191319-c6fb62004040?auto=format&fit=crop&w=1200&q=80",
  Science:       "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80",
  Santé:         "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80",
  Immobilier:    "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80",
  Sport:         "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80",
  Culture:       "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80",
};

function pickTag(xml: string, tag: string) {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeHtmlEntities(match[1]) : "";
}

function parseItems(xml: string) {
  return [...xml.matchAll(/<item[\s\S]*?<\/item>/gi)].map((match) => match[0]);
}

/**
 * Google News RSS descriptions contain source aggregation lines like:
 *   "L'Équipe Championnats de France: Marchand frappe fort\nLe Monde - Titre"
 * Strip everything after the first sentence or after a newline followed by a source.
 */
function cleanGoogleNewsDescription(raw: string): string {
  // Strip HTML then split on newlines
  const plain = stripHtml(raw).trim();
  // Lines after the first often look like "Source - Title" or "Source: Title"
  // Keep only the first line if subsequent ones match that source-title pattern
  const lines = plain.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length <= 1) return plain;

  const sourceLinePattern = /^[A-ZÀ-Ü][^.!?]{0,60}[:–-]\s+.{5,}/;
  const firstLine = lines[0];
  const restAreSourceLines = lines.slice(1).every((l) => sourceLinePattern.test(l));
  return restAreSourceLines ? firstLine : lines.slice(0, 2).join(" ");
}

function getImage(item: string, description: string) {
  return (
    item.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i)?.[1] ??
    item.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]+type=["']image\//i)?.[1] ??
    description.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] ??
    ""
  );
}

export function slugify(title: string) {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

function wordsFrom(text: string): string[] {
  return cleanArticleText(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .match(/[a-z0-9]{3,}/g) ?? [];
}

function similarity(a: string, b: string) {
  const left = new Set(wordsFrom(a));
  const right = new Set(wordsFrom(b));
  if (left.size === 0 || right.size === 0) return 0;
  const intersection = [...left].filter((word) => right.has(word)).length;
  return intersection / Math.max(left.size, right.size);
}


function scoreArticle(article: Omit<Article, "score">) {
  const ageHours = Math.max(0, (Date.now() - new Date(article.publishedAt).getTime()) / 36e5);
  const freshness = Math.max(0, 80 - ageHours * 3);
  const descriptionScore = Math.min(30, article.description.length / 6);
  const sourceScore = knownSources.has(article.source) ? 25 : 10;
  const wordScore = Math.min(25, article.words.length * 1.5);
  return Math.round(freshness + descriptionScore + sourceScore + wordScore);
}

export function extractSource(title: string) {
  const parts = title.split(/\s+-\s+/);
  return parts.length > 1 ? cleanArticleText(parts.at(-1)) : "Google News";
}

export function extractTitle(title: string) {
  return cleanArticleText(title.replace(/\s+-\s+[^-]+$/g, "")) || cleanArticleText(title);
}

export function parseGoogleNewsRss(xml: string): Article[] {
  const seenLinks = new Set<string>();
  const seenTitles: string[] = [];

  return parseItems(xml)
    .map((item, index): Article | null => {
      const rawTitle = cleanArticleText(pickTag(item, "title"));
      const title = extractTitle(rawTitle);
      const source = extractSource(rawTitle);
      const link = cleanArticleText(pickTag(item, "link"));
      const rawDescription = pickTag(item, "description");
      const description = createCleanExcerpt(
        title,
        cleanGoogleNewsDescription(rawDescription),
        "La rédaction suit cette information via Google News France, en croisant les sources disponibles avant publication.",
      );
      const publishedAt = cleanArticleText(pickTag(item, "pubDate")) || new Date().toISOString();
      const category = categoryFor(title, description);
      const image = cleanArticleText(getImage(item, rawDescription)) || fallbackImages[category] || `https://source.unsplash.com/1200x675/?${buildImageQuery(category, title, description)}`;
      const words = wordsFrom(`${title} ${description}`);
      const slug = slugify(title) || `article-${index}`;
      const baseArticle = {
        id: `${index}-${link || title}`,
        slug,
        title,
        link,
        source,
        publishedAt,
        description,
        image,
        category,
        author: source !== "Google News" ? source : undefined,
        words,
      };

      const scored = { ...baseArticle, score: scoreArticle(baseArticle) };
      const validation = validateArticleCoherence(scored);
      const def = getCategoryDefinition(category);

      return {
        ...scored,
        image: validation.checks.image ? image : fallbackImages[category] || `https://source.unsplash.com/1200x675/?${buildImageQuery(category, title, description)}`,
        editorialTopic: inferEditorialTopic(title, description, words),
        editorialMood: inferEditorialMood(title, description),
        coherenceScore: validation.score,
        coherenceStatus: validation.status,
        score: validation.status === "blocked" ? Math.min(scored.score, 30) : scored.score + Math.round(validation.score / 10) + (def.keywords.some((kw) => words.includes(kw)) ? 5 : 0),
      };
    })
    .filter((article): article is Article => {
      if (!article?.title || !article.link) return false;
      if (seenLinks.has(article.link)) return false;
      if (seenTitles.some((title) => similarity(title, article.title) > 0.9)) return false;
      seenLinks.add(article.link);
      seenTitles.push(article.title);
      return true;
    })
    .sort((a, b) => b.score - a.score);
}

export function extractTrendingTopics(articles: Article[]) {
  const stopWords = new Set(["avec", "dans", "pour", "plus", "sur", "aux", "des", "les", "une", "son", "ses", "est", "par", "qui", "que"]);
  const counts = new Map<string, number>();

  articles.flatMap((article) => article.words).forEach((word) => {
    if (stopWords.has(word)) return;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  });

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([label, count]) => ({ label: `#${label.charAt(0).toUpperCase()}${label.slice(1)}`, count }));
}

const ALL_CATEGORIES: NewsCategory[] = ["France", "International", "Business", "Tech", "Crypto", "Sport", "Politique", "Science", "Santé", "Immobilier", "Culture"];

export function buildCategorySections(articles: Article[]) {
  return ALL_CATEGORIES.map((category) => ({
    category,
    articles: articles.filter((article) => article.category === category).slice(0, 6),
  }));
}
