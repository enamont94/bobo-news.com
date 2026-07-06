import type { CategorySlug } from "@/lib/types";

/**
 * Thème éditorial déduit d'un article, utilisé pour choisir un visuel de secours
 * cohérent avec le sujet réel (pas seulement la catégorie). Ex : un article OTAN
 * en "international" doit tomber sur un visuel `defense`/`diplomacy`, pas un globe.
 */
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
  // Keep older themes for backward compatibility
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

type ThemeInput = {
  title?: string;
  tags?: string[];
  slug?: string;
  category?: CategorySlug | string;
  sourceName?: string;
  excerpt?: string;
};

// Ordre = priorité. Les thèmes très spécifiques d'abord.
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

export function getEditorialImageTheme(input: ThemeInput): EditorialImageTheme | undefined {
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
