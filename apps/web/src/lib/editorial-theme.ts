import type { CategorySlug } from "@/lib/types";

/**
 * Thème éditorial déduit d'un article, utilisé pour choisir un visuel de secours
 * cohérent avec le sujet réel (pas seulement la catégorie). Ex : un article OTAN
 * en "international" doit tomber sur un visuel `defense`/`diplomacy`, pas un globe.
 */
export type EditorialImageTheme =
  | "defense"
  | "diplomacy"
  | "geopolitics"
  | "economy"
  | "weather"
  | "health"
  | "education"
  | "justice"
  | "cybersecurity"
  | "ai"
  | "software"
  | "football"
  | "athletics"
  | "space"
  | "research"
  | "climate"
  | "cinema"
  | "music"
  | "literature"
  | "art"
  | "politics"
  | "politics-reform"
  | "politics-parliament"
  | "politics-budget"
  | "politics-election"
  | "social-dialogue"
  | "society"
  | "media";

type ThemeInput = {
  title?: string;
  tags?: string[];
  slug?: string;
  category?: CategorySlug | string;
  sourceName?: string;
};

// Ordre = priorité. Les thèmes très spécifiques d'abord.
const themeKeywords: Array<{ theme: EditorialImageTheme; keywords: string[] }> = [
  { theme: "social-dialogue", keywords: ["concertation", "dialogue social", "partenaires sociaux", "negociation sociale", "négociation sociale", "table ronde", "syndicat", "patronat", "medef", "cgt", "cfdt"] },
  { theme: "politics-reform", keywords: ["retraite", "reforme", "réforme", "pension", "penibilite", "pénibilité", "carrieres longues", "carrières longues"] },
  { theme: "politics-budget", keywords: ["budget", "bercy", "deficit", "déficit", "finances publiques", "impot", "impôt", "loi de finances", "credits", "crédits"] },
  { theme: "politics-election", keywords: ["election", "élection", "scrutin", "campagne electorale", "campagne électorale", "urne", "candidat", "second tour"] },
  { theme: "politics-parliament", keywords: ["assemblee", "assemblée", "parlement", "senat", "sénat", "hemicycle", "hémicycle", "depute", "député", "motion"] },
  { theme: "defense", keywords: ["otan", "nato", "defense", "défense", "militaire", "armee", "armée", "guerre", "missile", "char", "soldat", "troupes", "frappe"] },
  { theme: "diplomacy", keywords: ["diplomat", "sommet", "traite", "traité", "accord", "onu", "ambassad", "negociation", "négociation", "bilateral", "g7", "g20"] },
  { theme: "geopolitics", keywords: ["frontiere", "frontière", "sanction", "geopolit", "géopolit", "annexion", "territoire", "conflit"] },
  { theme: "cybersecurity", keywords: ["cyber", "hacker", "piratage", "ransomware", "faille", "securite informatique", "sécurité informatique", "donnees personnelles", "données personnelles", "rgpd"] },
  { theme: "ai", keywords: ["ia", "intelligence artificielle", "openai", "chatgpt", "modele", "modèle", "llm", "algorithme", "machine learning"] },
  { theme: "software", keywords: ["application", "logiciel", "app", "startup", "plateforme", "reseaux sociaux", "réseaux sociaux", "whatsapp", "smartphone", "interface"] },
  { theme: "space", keywords: ["espace", "spatial", "fusee", "fusée", "satellite", "exoplan", "nasa", "esa", "astronaut", "orbite", "lune", "mars"] },
  { theme: "climate", keywords: ["climat", "rechauffement", "réchauffement", "carbone", "emission", "émission", "canicule", "secheresse", "sécheresse", "inondation", "meteo", "météo"] },
  { theme: "health", keywords: ["sante", "santé", "hopital", "hôpital", "virus", "vaccin", "epidemie", "épidémie", "medecin", "médecin", "maladie", "cancer"] },
  { theme: "research", keywords: ["recherche", "etude", "étude", "laboratoire", "science", "decouverte", "découverte", "chercheur", "microscope", "adn"] },
  { theme: "justice", keywords: ["justice", "proces", "procès", "tribunal", "juge", "condamn", "enquete", "enquête", "loi", "parquet", "cour"] },
  { theme: "economy", keywords: ["budget", "economie", "économie", "inflation", "bourse", "impot", "impôt", "croissance", "entreprise", "emploi", "salaire", "bce"] },
  { theme: "education", keywords: ["education", "éducation", "ecole", "école", "universite", "université", "eleve", "élève", "etudiant", "étudiant", "bac", "enseignant"] },
  { theme: "football", keywords: ["football", "ligue", "mercato", "coupe du monde", "psg", "ballon", "match", "but", "selection", "sélection", "champions"] },
  { theme: "athletics", keywords: ["athletisme", "athlétisme", "marathon", "tennis", "cyclisme", "tour de france", "jo", "jeux olympiques", "natation", "rugby", "basket"] },
  { theme: "cinema", keywords: ["cinema", "cinéma", "film", "festival", "realisateur", "réalisateur", "acteur", "serie", "série", "cannes", "oscar"] },
  { theme: "music", keywords: ["musique", "concert", "album", "chanteur", "chanteuse", "rappeur", "festival de musique", "tournee", "tournée"] },
  { theme: "literature", keywords: ["livre", "roman", "auteur", "ecrivain", "écrivain", "prix litteraire", "prix littéraire", "edition", "édition"] },
  { theme: "art", keywords: ["exposition", "musee", "musée", "peinture", "artiste", "galerie", "sculpture", "patrimoine"] },
  { theme: "media", keywords: ["media", "média", "presse", "journal", "television", "télévision", "audiovisuel"] },
  { theme: "politics", keywords: ["gouvernement", "assemblee", "assemblée", "election", "élection", "ministre", "president", "président", "senat", "sénat", "vote", "reforme", "réforme"] },
  { theme: "society", keywords: ["societe", "société", "transport", "greve", "grève", "manifestation", "logement", "retraite", "insecurite", "insécurité"] },
];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export function getEditorialImageTheme(input: ThemeInput): EditorialImageTheme | undefined {
  const haystack = normalize(
    [input.title, ...(input.tags ?? []), input.slug, input.sourceName, input.category]
      .filter(Boolean)
      .join(" "),
  );

  if (!haystack.trim()) {
    return undefined;
  }

  return themeKeywords.find((entry) => entry.keywords.some((keyword) => haystack.includes(normalize(keyword))))?.theme;
}
