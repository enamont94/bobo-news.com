import { searchArticleImage, validateCandidateImage, isLogoUrl } from "./image-search";

const MEDIA_WITH_LOGO_PATTERNS = [
  "france 24", "france24", "france-24",
  "franceinfo", "france info", "france-info",
  "le monde", "lemonde",
  "bfmtv", "bfm tv",
  "cnews",
  "rfi",
  "rmc sport", "rmcsport", "rmc",
  "europe 1", "europe1",
  "rtl",
  "france inter", "franceinter",
  "france tv", "francetv", "f2",
  "tf1", "lci",
  "futura sciences", "futura-sciences",
  "le figaro", "lefigaro",
  "liberation", "liberation",
  "ouest-france", "ouest france",
  "sud ouest", "sud-ouest",
  "la croix",
  "mediapart",
  "l'express", "lexpress",
  "le point", "lepoint",
  "les echos", "lesechos",
  "la tribune", "latribune",
];

export function isMediaWithLogo(sourceName?: string): boolean {
  if (!sourceName) return false;
  const normalized = sourceName.toLowerCase();
  return MEDIA_WITH_LOGO_PATTERNS.some((pattern) => normalized.includes(pattern));
}

export type EditorialImageTheme =
  | "nato"
  | "defense"
  | "diplomacy"
  | "ukraine"
  | "war"
  | "middle-east"
  | "international"
  | "politics"
  | "social-dialogue"
  | "pension-reform"
  | "budget"
  | "economy"
  | "health"
  | "education"
  | "justice"
  | "weather"
  | "heatwave"
  | "cybersecurity"
  | "ai"
  | "data-center"
  | "sport"
  | "football"
  | "science"
  | "space"
  | "climate"
  | "culture"
  | "cinema"
  | "music"
  | "generic"
  // Older compatibility themes
  | "geopolitics"
  | "software"
  | "athletics"
  | "research"
  | "literature"
  | "art"
  | "society"
  | "media"
  | "politics-reform"
  | "politics-parliament"
  | "politics-budget"
  | "politics-election";

const themeKeywords: Array<{ theme: EditorialImageTheme; keywords: string[] }> = [
  { theme: "nato", keywords: ["otan", "nato", "stoltenberg", "rutte", "atlantique nord", "alliance atlantique"] },
  { theme: "ukraine", keywords: ["ukraine", "kyiv", "kiev", "zelensky", "donbass", "kharkiv", "kherson", "koursk", "crimee", "crimée"] },
  { theme: "middle-east", keywords: ["gaza", "israel", "israël", "palestine", "liban", "beyrouth", "hamas", "hezbollah", "tsahal", "tel aviv", "teheran", "téhéran", "iran", "yemen", "yémen", "moyen-orient", "proche-orient"] },
  { theme: "war", keywords: ["guerre", "war", "combat", "invasion", "bombardement", "frappe aerienne", "frappe aérienne", "missile", "drone suicide", "soldat", "troupes", "militaire", "front", "tranches"] },
  { theme: "defense", keywords: ["defense", "défense", "pentagone", "armee", "armée", "char", "blindes", "blindés", "porte-avions", "dassault", "rafale", "f-35", "armement", "munitions"] },
  { theme: "pension-reform", keywords: ["retraite", "reforme des retraites", "réforme des retraites", "pension", "penibilite", "pénibilité", "carrieres longues", "carrières longues", "64 ans", "age de depart", "âge de départ"] },
  { theme: "social-dialogue", keywords: ["concertation", "dialogue social", "partenaires sociaux", "negociation sociale", "négociation sociale", "table ronde", "syndicat", "patronat", "medef", "cgt", "cfdt", "fo", "greve", "grève", "manifestation", "mobilisation"] },
  { theme: "heatwave", keywords: ["canicule", "heatwave", "forte chaleur", "secheresse", "sécheresse", "temperature record", "température record", "vigilance rouge", "vigilance orange"] },
  { theme: "weather", keywords: ["meteo", "météo", "temperature", "température", "pluie", "soleil", "orage", "tempête", "neige", "inondation", "climatologie"] },
  { theme: "cybersecurity", keywords: ["cyber", "hacker", "piratage", "ransomware", "faille", "securite informatique", "sécurité informatique", "donnees personnelles", "données personnelles", "rgpd", "phishing"] },
  { theme: "data-center", keywords: ["data center", "data-center", "centre de donnees", "centre de données", "salle serveurs", "salle serveur", "datacenter"] },
  { theme: "ai", keywords: ["ia", "intelligence artificielle", "openai", "chatgpt", "midjourney", "claude", "gemini", "modele", "modèle", "llm", "algorithme", "machine learning", "deep learning"] },
  { theme: "software", keywords: ["application", "logiciel", "app", "startup", "plateforme", "reseaux sociaux", "réseaux sociaux", "whatsapp", "smartphone", "interface"] },
  { theme: "space", keywords: ["espace", "spatial", "fusee", "fusée", "satellite", "exoplan", "nasa", "esa", "astronaut", "orbite", "lune", "mars", "spacex", "ariane"] },
  { theme: "climate", keywords: ["climat", "rechauffement", "réchauffement", "carbone", "emission", "émission", "co2", "ecologie", "écologie", "transition ecologique", "transition écologique", "cop28", "cop29"] },
  { theme: "health", keywords: ["sante", "santé", "hopital", "hôpital", "virus", "vaccin", "epidemie", "épidémie", "medecin", "médecin", "maladie", "cancer", "clinique", "chu", "paracétamol", "doliprane"] },
  { theme: "research", keywords: ["recherche", "etude", "étude", "laboratoire", "science", "decouverte", "découverte", "chercheur", "microscope", "adn"] },
  { theme: "justice", keywords: ["justice", "proces", "procès", "tribunal", "juge", "condamn", "enquete", "enquête", "loi", "parquet", "cour", "avocat", "procureur", "garde à vue"] },
  { theme: "budget", keywords: ["budget", "bercy", "deficit", "déficit", "finances publiques", "impot", "impôt", "loi de finances", "credits", "crédits", "dette publique", "49.3"] },
  { theme: "economy", keywords: ["economie", "économie", "inflation", "bourse", "croissance", "entreprise", "emploi", "salaire", "bce", "taux", "pib", "pouvoir d'achat"] },
  { theme: "education", keywords: ["education", "éducation", "ecole", "école", "universite", "université", "eleve", "élève", "etudiant", "étudiant", "bac", "enseignant", "professeur", "lycée", "collège"] },
  { theme: "football", keywords: ["football", "ligue", "mercato", "coupe du monde", "psg", "ballon", "match", "but", "selection nationale", "sélection nationale", "champions", "mbappe", "psg"] },
  { theme: "athletics", keywords: ["athletisme", "athlétisme", "marathon", "tennis", "cyclisme", "tour de france", "jo", "jeux olympiques", "natation", "rugby", "basket"] },
  { theme: "cinema", keywords: ["cinema", "cinéma", "film", "festival", "realisateur", "réalisateur", "acteur", "serie", "série", "cannes", "oscar"] },
  { theme: "music", keywords: ["musique", "concert", "album", "chanteur", "chanteuse", "rappeur", "festival de musique", "tournee", "tournée"] },
  { theme: "literature", keywords: ["livre", "roman", "auteur", "ecrivain", "écrivain", "prix litteraire", "prix littéraire", "edition", "édition"] },
  { theme: "art", keywords: ["exposition", "musee", "musée", "peinture", "artiste", "galerie", "sculpture", "patrimoine"] },
  { theme: "media", keywords: ["media", "média", "presse", "journal", "television", "télévision", "audiovisuel"] },
  { theme: "politics", keywords: ["gouvernement", "assemblee", "assemblée", "election", "élection", "ministre", "president", "président", "senat", "sénat", "vote", "parlement", "elysée", "matignon", "motion de censure"] },
  { theme: "diplomacy", keywords: ["diplomat", "sommet", "traite", "traité", "accord", "onu", "ambassad", "negociation", "négociation", "bilateral", "g7", "g20", "quai d'orsay"] },
  { theme: "society", keywords: ["societe", "société", "transport", "logement", "insecurite", "insécurité", "sondage", "opinion"] },
];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export function getEditorialImageTheme(input: { title?: string; tags?: string[]; slug?: string; category?: string; sourceName?: string; excerpt?: string }): EditorialImageTheme | undefined {
  const haystack = normalize(
    [input.title, ...(input.tags ?? []), input.slug, input.sourceName, input.category, input.excerpt]
      .filter(Boolean)
      .join(" "),
  );

  if (!haystack.trim()) {
    return undefined;
  }

  return themeKeywords.find((entry) =>
    entry.keywords.some((keyword) => {
      const normalizedKeyword = normalize(keyword);
      if (normalizedKeyword.length <= 4) {
        const escaped = normalizedKeyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(`(?:^|\\s|[.,;!?'"\\(\\)\\[\\]\\{\\}\\+\\-])(${escaped})(?:$|\\s|[.,;!?'"\\(\\)\\[\\]\\{\\}\\+\\-])`, "i");
        return regex.test(haystack);
      }
      return haystack.includes(normalizedKeyword);
    })
  )?.theme;
}

type LocalStockEntry = {
  path: string;
  alt: string;
  credit?: string;
};

const EDITORIAL_PHOTO_BY_THEME: Record<string, LocalStockEntry> = {
  france: { path: "/media/photos/editorial/france.jpg", alt: "Scène de vie urbaine dans une ville française" },
  international: { path: "/media/photos/editorial/international.jpg", alt: "Réunion de travail autour d'une table" },
  diplomacy: { path: "/media/photos/editorial/international.jpg", alt: "Réunion diplomatique autour d'une table" },
  defense: { path: "/media/photos/editorial/international.jpg", alt: "Réunion stratégique internationale" },
  nato: { path: "/media/photos/editorial/international.jpg", alt: "Réunion internationale de haut niveau" },
  politics: { path: "/media/photos/editorial/politics.jpg", alt: "Hémicycle parlementaire contemporain" },
  justice: { path: "/media/photos/editorial/politics.jpg", alt: "Architecture institutionnelle et espace de débat" },
  tech: { path: "/media/photos/editorial/tech.jpg", alt: "Baies de serveurs dans un centre de données" },
  ai: { path: "/media/photos/editorial/tech.jpg", alt: "Infrastructure informatique et réseau de données" },
  cybersecurity: { path: "/media/photos/editorial/tech.jpg", alt: "Réseau de serveurs sécurisé" },
  "data-center": { path: "/media/photos/editorial/tech.jpg", alt: "Centre de données en fonctionnement" },
  science: { path: "/media/photos/editorial/science.jpg", alt: "Équipement scientifique dans un laboratoire" },
  health: { path: "/media/photos/editorial/science.jpg", alt: "Équipement médical et recherche clinique" },
  space: { path: "/media/photos/editorial/science.jpg", alt: "Recherche scientifique en laboratoire" },
  sport: { path: "/media/photos/editorial/sport.jpg", alt: "Stade et piste d'athlétisme" },
  football: { path: "/media/photos/editorial/sport.jpg", alt: "Stade sportif avant une compétition" },
  culture: { path: "/media/photos/editorial/culture.jpg", alt: "Scène de spectacle en plein air" },
  cinema: { path: "/media/photos/editorial/culture.jpg", alt: "Scène culturelle éclairée" },
  music: { path: "/media/photos/editorial/culture.jpg", alt: "Scène de concert et public" },
  generic: { path: "/media/photos/editorial/france.jpg", alt: "Scène urbaine éditoriale" },
};

const LOCAL_STOCK_BY_THEME: Record<string, LocalStockEntry[]> = {
  nato: [
    { path: "/media/photos/defense/world-flags.webp", alt: "Drapeaux de l'OTAN lors d'un sommet diplomatique" },
    { path: "/media/photos/defense/europe-security.webp", alt: "Sommet de l'alliance atlantique" },
  ],
  defense: [
    { path: "/media/photos/defense/europe-security.webp", alt: "Sommet diplomatique de la défense" },
    { path: "/media/photos/defense/global-map.webp", alt: "Carte stratégique militaire et sécurité" },
    { path: "/media/photos/defense/world-flags.webp", alt: "Drapeaux et diplomatie de la défense" },
  ],
  diplomacy: [
    { path: "/media/photos/diplomacy/diplomacy-summit.webp", alt: "Table de négociation lors d'un sommet international" },
    { path: "/media/photos/diplomacy/world-flags.webp", alt: "Salle de conférence de presse diplomatique" },
  ],
  ukraine: [
    { path: "/media/photos/defense/europe-security.webp", alt: "Réunion diplomatique sur le dossier Ukraine" },
    { path: "/media/photos/defense/world-flags.webp", alt: "Drapeaux européens et internationaux" },
  ],
  war: [
    { path: "/media/photos/defense/europe-security.webp", alt: "Sommet extraordinaire sur la sécurité" },
    { path: "/media/photos/defense/global-map.webp", alt: "Carte géopolitique du conflit" },
  ],
  "middle-east": [
    { path: "/media/photos/diplomacy/world-flags.webp", alt: "Drapeaux de pays concernés lors d'une session de l'ONU" },
    { path: "/media/photos/diplomacy/diplomacy-summit.webp", alt: "Sommet diplomatique pour la paix au Moyen-Orient" },
  ],
  international: [
    { path: "/media/photos/diplomacy/world-flags.webp", alt: "Conférence internationale de presse" },
    { path: "/media/photos/defense/global-map.webp", alt: "Carte du globe et relations internationales" },
  ],
  politics: [
    { path: "/media/photos/politics/parliament-hemicycle.webp", alt: "L'hémicycle du parlement en session" },
    { path: "/media/photos/politics/government-press.webp", alt: "Tribune officielle du gouvernement" },
    { path: "/media/photos/politics/election-campaign.webp", alt: "Bureau de vote et scrutin républicain" },
  ],
  "social-dialogue": [
    { path: "/media/photos/politics/social-dialogue-table.webp", alt: "Table de réunion et concertation sociale" },
  ],
  "pension-reform": [
    { path: "/media/photos/politics/social-dialogue-table.webp", alt: "Négociations autour de la réforme des retraites" },
    { path: "/media/photos/politics/parliament-hemicycle.webp", alt: "Débats parlementaires sur les retraites" },
  ],
  budget: [
    { path: "/media/photos/politics/social-dialogue-table.webp", alt: "Graphiques et documents financiers du budget" },
    { path: "/media/photos/politics/government-press.webp", alt: "Annonce du projet de loi de finances" },
  ],
  economy: [
    { path: "/media/photos/politics/social-dialogue-table.webp", alt: "Statistiques économiques" },
    { path: "/media/photos/generic/paris-skyline.webp", alt: "Quartier d'affaires et économie" },
  ],
  health: [
    { path: "/media/photos/science/laboratory.webp", alt: "Personnel en soins médicaux" },
  ],
  education: [
    { path: "/media/photos/politics/government-press.webp", alt: "Ministère de l'Éducation nationale" },
  ],
  justice: [
    { path: "/media/photos/politics/government-press.webp", alt: "Conférence de presse au ministère de la Justice" },
  ],
  weather: [
    { path: "/media/photos/weather/heatwave-city.webp", alt: "Ville sous un fort ensoleillement" },
  ],
  heatwave: [
    { path: "/media/photos/weather/heatwave-city.webp", alt: "Alerte canicule et fortes chaleurs en ville" },
  ],
  cybersecurity: [
    { path: "/media/photos/tech/server-room.webp", alt: "Baies de serveurs sécurisées" },
  ],
  ai: [
    { path: "/media/photos/tech/ai-network.webp", alt: "Représentation schématique d'un réseau neuronal" },
    { path: "/media/photos/tech/server-room.webp", alt: "Salle de serveurs haute performance pour l'IA" },
  ],
  "data-center": [
    { path: "/media/photos/tech/data-center.webp", alt: "Allée de serveurs dans un centre de données" },
    { path: "/media/photos/tech/server-room.webp", alt: "Serveurs informatiques" },
  ],
  sport: [
    { path: "/media/photos/sport/stadium.webp", alt: "Terrain de sport et tribune" },
    { path: "/media/photos/sport/sports-arena.webp", alt: "Complexe sportif" },
  ],
  football: [
    { path: "/media/photos/sport/football-match.webp", alt: "Action de jeu lors d'un match de football" },
    { path: "/media/photos/sport/stadium.webp", alt: "Stade de football" },
  ],
  science: [
    { path: "/media/photos/science/laboratory.webp", alt: "Équipement scientifique de laboratoire" },
    { path: "/media/photos/science/research-lab.webp", alt: "Recherche en laboratoire" },
  ],
  space: [
    { path: "/media/photos/science/space-exploration.webp", alt: "Satellite en orbite spatiale" },
  ],
  climate: [
    { path: "/media/photos/weather/heatwave-city.webp", alt: "Impact du climat et météo" },
    { path: "/media/photos/science/research-lab.webp", alt: "Analyses scientifiques climatiques" },
  ],
  culture: [
    { path: "/media/photos/culture/art-exhibition.webp", alt: "Visiteurs dans une galerie d'art" },
    { path: "/media/photos/culture/cinema-hall.webp", alt: "Salle de cinéma" },
  ],
  cinema: [
    { path: "/media/photos/culture/cinema-hall.webp", alt: "Écran et sièges de cinéma" },
  ],
  music: [
    { path: "/media/photos/culture/concert-stage.webp", alt: "Scène de concert éclairée" },
  ],
  generic: [
    { path: "/media/photos/generic/paris-skyline.webp", alt: "Vue générale éditoriale" },
    { path: "/media/photos/generic/research-lab.webp", alt: "Bureau de rédaction et recherche" },
  ],
};

function stableHash(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function pickEntry(entries: LocalStockEntry[], seed: string): LocalStockEntry {
  return entries[stableHash(seed) % entries.length];
}

export type ImageResolution = {
  imageUrl: string | null;
  imageAlt: string;
  imageCredit?: string;
  imageSource?: string;
  imageKind: "specific" | "source" | "opengraph" | "wikimedia" | "pexels" | "unsplash" | "google_custom" | "openverse" | "stock" | "generated" | "fallback";
  imageTheme: string;
  confidence: number;
  provider?: "rss" | "opengraph" | "google" | "unsplash" | "pexels" | "wikimedia" | "openverse" | "local" | "fallback";
};

async function extractOpenGraphImage(sourceUrl: string): Promise<{ url: string; alt?: string } | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const response = await fetch(sourceUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; BoboNewsBot/1.0)" },
      redirect: "follow",
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) return null;

    const html = await response.text();
    const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
      ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    const twitterMatch = html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    const altMatch = html.match(/<meta[^>]+property=["']og:image:alt["'][^>]+content=["']([^"']+)["']/i);

    const url = ogMatch?.[1] ?? twitterMatch?.[1];
    if (!url) return null;

    return { url, alt: altMatch?.[1] };
  } catch {
    return null;
  }
}

export async function resolveBestArticleImage(
  article: {
    title: string;
    category: string;
    tags?: string[];
    slug?: string;
    sourceName?: string;
    sourceUrl?: string;
    imageUrl?: string;
    imageAlt?: string;
    imageCredit?: string;
    imageSource?: string;
    imageKind?: string;
    excerpt?: string;
  },
  env: any,
): Promise<ImageResolution> {
  const theme = getEditorialImageTheme(article) || "generic";
  const altBase = article.imageAlt?.trim() || article.title || `Illustration éditoriale pour ${article.category}`;

  // Recherche d'abord une image liée au titre et aux tags. Les photos RSS et
  // les images OG des médias sources ne sont jamais reprises automatiquement.
  try {
    const result = await searchArticleImage(article.title, article.tags, article.category, env, { preferProvider: "google" });
    if (result && result.url && validateCandidateImage(result)) {
      let confidence = 70;
      if (result.source === "openverse") confidence = 85;
      else if (result.source === "google") confidence = 90;
      else if (result.source === "unsplash" || result.source === "pexels") confidence = 80;
      else if (result.source === "wikimedia") confidence = 75;

      return {
        imageUrl: result.url,
        imageAlt: result.alt || altBase,
        imageCredit: result.credit,
        imageSource: result.source,
        imageKind: result.source === "google" ? "google_custom" : result.source === "openverse" ? "openverse" : result.source === "unsplash" ? "unsplash" : result.source === "pexels" ? "pexels" : result.source === "wikimedia" ? "wikimedia" : "stock",
        imageTheme: theme,
        confidence,
        provider: result.source,
      };
    }
  } catch (e) {
    console.error("[Worker Search API Error]", e);
  }

  // Une image spécifique choisie manuellement reste intacte si la recherche
  // n'a rien trouvé.
  if (article.imageKind === "specific" && article.imageUrl) {
    const isLocal = article.imageUrl.startsWith("/") || article.imageUrl.includes("localhost") || article.imageUrl.includes("bobo-news.com");
    if (isLocal || !isLogoUrl(article.imageUrl)) {
      return {
        imageUrl: article.imageUrl,
        imageAlt: altBase,
        imageCredit: article.imageCredit,
        imageSource: article.imageSource || (isLocal ? "local" : "source"),
        imageKind: (article.imageKind as any) || (isLocal ? "specific" : "source"),
        imageTheme: theme,
        confidence: 100,
        provider: isLocal ? "local" : "rss",
      };
    }
  }

  // Fallback local uniquement si aucune image proche n'a été trouvée.
  const seed = [article.slug, article.category, ...(article.tags ?? []), article.title].filter(Boolean).join("|");
  const editorialPhoto = EDITORIAL_PHOTO_BY_THEME[theme] ?? EDITORIAL_PHOTO_BY_THEME[article.category] ?? EDITORIAL_PHOTO_BY_THEME.generic;
  if (editorialPhoto) {
    return {
      imageUrl: editorialPhoto.path,
      imageAlt: editorialPhoto.alt || altBase,
      imageCredit: editorialPhoto.credit,
      imageSource: "local",
      imageKind: "stock",
      imageTheme: theme,
      confidence: 50,
      provider: "local",
    };
  }

  // Legacy local stock photo by theme
  const themeEntries = theme ? (LOCAL_STOCK_BY_THEME[theme] ?? []) : [];
  if (themeEntries.length > 0) {
    const entry = pickEntry(themeEntries, seed + theme);
    return {
      imageUrl: entry.path,
      imageAlt: entry.alt || altBase,
      imageCredit: entry.credit,
      imageSource: "local",
      imageKind: "stock",
      imageTheme: theme,
      confidence: 50,
      provider: "local",
    };
  }

  // 4. Fallback final (generic local photo)
  const genericEntries = LOCAL_STOCK_BY_THEME.generic;
  const entry = pickEntry(genericEntries, seed);
  return {
    imageUrl: entry.path,
    imageAlt: entry.alt || altBase,
    imageCredit: entry.credit,
    imageSource: "local",
    imageKind: "stock",
    imageTheme: theme,
    confidence: 50,
    provider: "local",
  };
}
