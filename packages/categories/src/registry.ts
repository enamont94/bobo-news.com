/**
 * Registre officiel des catégories de Bobo News : SOURCE UNIQUE de vérité.
 *
 * Utilisé tel quel par le site (Next.js), le Worker d'automatisation (agents rédactionnels,
 * publication, réseaux sociaux) et servi en JSON à Studio Bobo News (`GET /api/categories`).
 * Les réglages modifiables depuis l'administration (objectifs, ordre, statut, sous-catégories,
 * règles) sont stockés en base (table `categories`) et fusionnés avec ce registre ; jamais
 * l'inverse : aucune catégorie principale n'est créée automatiquement.
 *
 * Module pur (aucune dépendance) : importable partout.
 */

export const REGISTRY_VERSION = 1;

export type CategoryId =
  | "france"
  | "international"
  | "politique"
  | "economie"
  | "societe"
  | "faits-divers"
  | "justice"
  | "sport"
  | "culture"
  | "divertissement"
  | "technologie"
  | "science"
  | "sante"
  | "environnement"
  | "lifestyle";

export interface Subcategory {
  id: string;
  label: string;
  /** Mots ou expressions (minuscules, sans accents) qui signalent la sous-catégorie. */
  keywords: string[];
}

export interface CategoryDefinition {
  /** Identifiant stable = slug public (jamais réutilisé pour autre chose). */
  id: CategoryId;
  slug: CategoryId;
  label: string;
  description: string;
  icon: string;
  color: string;
  order: number;
  active: boolean;
  /** Anciens slugs, libellés ou variantes rencontrés dans les données (minuscules, sans accents). */
  aliases: string[];
  subcategories: Subcategory[];
  /** Règles de classification : expressions signalant la catégorie (minuscules, sans accents). */
  keywords: string[];
  hashtags: string[];
  /** Objectif de publication quotidien par défaut (modifiable dans l'administration). */
  dailyTarget: number;
}

const sub = (id: string, label: string, keywords: string[]): Subcategory => ({ id, label, keywords });

export const CATEGORY_REGISTRY: readonly CategoryDefinition[] = [
  {
    id: "france", slug: "france", label: "France", order: 1, active: true, icon: "flag", color: "#1d4ed8", dailyTarget: 2,
    description: "L'actualité générale en France : régions, vie quotidienne, institutions locales.",
    aliases: ["france", "francais", "hexagone", "national", "a-la-une", "a la une", "une"],
    subcategories: [sub("regions", "Régions", ["region", "departement", "commune", "maire", "municipal"]), sub("outre-mer", "Outre-mer", ["outre-mer", "guadeloupe", "martinique", "reunion", "mayotte", "guyane", "nouvelle-caledonie", "polynesie", "saint-martin"])],
    keywords: ["en france", "hexagone", "prefecture", "prefet", "departement", "commune", "maire", "conseil municipal"],
    hashtags: ["#France", "#ActuFrance"],
  },
  {
    id: "international", slug: "international", label: "International", order: 2, active: true, icon: "globe", color: "#0e7490", dailyTarget: 2,
    description: "Les grands événements dans le monde et leurs conséquences.",
    aliases: ["international", "monde", "etranger", "world", "europe", "geopolitique"],
    subcategories: [sub("europe", "Europe", ["union europeenne", "bruxelles", "commission europeenne"]), sub("conflits", "Conflits", ["guerre", "frappe", "armee", "cessez-le-feu", "offensive", "missile"]), sub("diplomatie", "Diplomatie", ["diplomatie", "sommet", "ambassade", "onu", "otan", "traite"])],
    keywords: ["onu", "otan", "union europeenne", "diplomatie", "sommet", "guerre", "ambassade", "gouvernement israelien", "kremlin", "maison blanche", "pekin", "washington", "moscou", "kiev", "gaza", "ukraine"],
    hashtags: ["#International", "#Monde"],
  },
  {
    id: "politique", slug: "politique", label: "Politique", order: 3, active: true, icon: "landmark", color: "#b91c1c", dailyTarget: 2,
    description: "Institutions, partis, élections, décisions publiques et campagnes.",
    aliases: ["politique", "politics", "gouvernement", "elections"],
    subcategories: [sub("elections", "Élections", ["election", "presidentielle", "legislatives", "municipales", "scrutin", "candidat", "sondage"]), sub("gouvernement", "Gouvernement", ["gouvernement", "premier ministre", "ministre", "conseil des ministres"]), sub("parlement", "Parlement", ["assemblee nationale", "senat", "depute", "senateur", "motion de censure", "projet de loi", "proposition de loi"])],
    keywords: ["gouvernement", "ministre", "premier ministre", "assemblee nationale", "senat", "depute", "senateur", "parti politique", "election", "presidentielle", "motion de censure", "projet de loi", "elysee", "matignon", "candidat", "meeting", "reforme", "lfi", "rassemblement national", "renaissance", "les republicains", "ecologistes", "socialiste"],
    hashtags: ["#Politique", "#PolitiqueFR"],
  },
  {
    id: "economie", slug: "economie", label: "Économie", order: 4, active: true, icon: "trending-up", color: "#a16207", dailyTarget: 1,
    description: "Entreprises, emploi, pouvoir d'achat, finance et immobilier.",
    aliases: ["economie", "economy", "finance", "business", "eco"],
    subcategories: [sub("entreprises", "Entreprises", ["entreprise", "groupe", "chiffre d'affaires", "resultats", "benefice", "rachat", "fusion", "pdg", "usine"]), sub("finance", "Finance", ["bourse", "cac 40", "marches", "banque", "taux", "bce", "inflation"]), sub("emploi", "Emploi", ["emploi", "chomage", "salaire", "licenciement", "smic", "greve"]), sub("immobilier", "Immobilier", ["immobilier", "logement", "loyer", "credit immobilier", "prix des maisons"])],
    keywords: ["economie", "entreprise", "chiffre d'affaires", "benefice", "bourse", "inflation", "croissance", "pib", "emploi", "chomage", "salaire", "pouvoir d'achat", "budget", "impots", "fiscal", "dette", "banque", "investissement", "milliards d'euros", "consommateurs"],
    hashtags: ["#Economie", "#Eco"],
  },
  {
    id: "societe", slug: "societe", label: "Société", order: 5, active: true, icon: "users", color: "#7c3aed", dailyTarget: 1,
    description: "Éducation, transports, religion, mobilisations et vie quotidienne.",
    aliases: ["societe", "society", "social"],
    subcategories: [sub("education", "Éducation", ["ecole", "college", "lycee", "universite", "eleves", "enseignants", "bac"]), sub("transports", "Transports", ["sncf", "train", "metro", "ratp", "aeroport", "transport"]), sub("retraites", "Retraites", ["retraite", "retraites", "pension"])],
    keywords: ["societe", "manifestation", "manifestants", "mobilisation", "ecole", "eleves", "enseignants", "universite", "transport", "sncf", "religion", "laicite", "immigration", "migrants", "famille", "logement social", "precarite", "pauvrete", "association", "benevoles", "hommage", "retraite"],
    hashtags: ["#Societe"],
  },
  {
    id: "faits-divers", slug: "faits-divers", label: "Faits divers", order: 6, active: true, icon: "siren", color: "#be123c", dailyTarget: 1,
    description: "Accidents, disparitions, drames et enquêtes en cours.",
    aliases: ["faits-divers", "faits divers", "fait divers", "fait-divers"],
    subcategories: [],
    keywords: ["disparition", "disparue", "accident", "drame", "meurtre", "homicide", "agression", "incendie", "corps sans vie", "victime", "blesse", "tue", "noye", "gendarmerie", "pompiers", "fusillade", "attaque au couteau", "enlevement", "secours"],
    hashtags: ["#FaitsDivers"],
  },
  {
    id: "justice", slug: "justice", label: "Justice", order: 7, active: true, icon: "scale", color: "#334155", dailyTarget: 1,
    description: "Procès, décisions de justice, enquêtes judiciaires et droit.",
    aliases: ["justice", "judiciaire", "tribunal", "droit"],
    subcategories: [],
    keywords: ["proces", "tribunal", "cour d'assises", "cour d'appel", "cassation", "conseil constitutionnel", "condamne", "condamnation", "mis en examen", "garde a vue", "parquet", "juge", "avocat", "plainte", "enquete judiciaire", "verdict", "peine", "prison", "relaxe"],
    hashtags: ["#Justice"],
  },
  {
    id: "sport", slug: "sport", label: "Sport", order: 8, active: true, icon: "trophy", color: "#15803d", dailyTarget: 2,
    description: "Compétitions, résultats et grands événements sportifs.",
    aliases: ["sport", "sports"],
    subcategories: [sub("football", "Football", ["football", "ligue 1", "ligue des champions", "psg", "mbappe", "coupe du monde", "fifa", "uefa", "eredivisie", "premier league", "liga"]), sub("tennis", "Tennis", ["tennis", "roland-garros", "wimbledon", "atp", "wta", "open d'australie", "us open"]), sub("formule-1", "Formule 1", ["formule 1", "f1", "grand prix", "ecurie", "pilote", "verstappen", "ferrari", "aston martin"]), sub("basketball", "Basketball", ["basket", "nba", "wembanyama", "euroligue"]), sub("rugby", "Rugby", ["rugby", "top 14", "xv de france", "six nations"]), sub("cyclisme", "Cyclisme", ["cyclisme", "tour de france", "peloton"]), sub("athletisme", "Athlétisme", ["athletisme", "marathon", "cross-country", "sprint", "championnats d'europe d'athletisme"])],
    keywords: ["match", "championnat", "competition", "joueur", "joueuse", "entraineur", "club", "victoire", "defaite", "score", "finale", "coupe", "ligue", "tournoi", "medaille", "champion", "championne", "equipe de france", "transfert", "stade", "podium"],
    hashtags: ["#Sport"],
  },
  {
    id: "culture", slug: "culture", label: "Culture", order: 9, active: true, icon: "palette", color: "#a21caf", dailyTarget: 1,
    description: "Cinéma, musique, littérature, arts et patrimoine.",
    aliases: ["culture", "arts", "cinema", "musique", "livres"],
    subcategories: [sub("cinema", "Cinéma", ["cinema", "film", "realisateur", "box-office", "festival de cannes", "cesar", "oscars"]), sub("musique", "Musique", ["musique", "album", "concert", "chanteur", "chanteuse", "rappeur", "tournee"]), sub("litterature", "Littérature", ["livre", "roman", "ecrivain", "prix goncourt", "editeur", "bande dessinee"]), sub("art", "Art", ["exposition", "musee", "peintre", "oeuvre", "patrimoine", "louvre"])],
    keywords: ["cinema", "film", "realisateur", "acteur", "actrice", "musique", "album", "concert", "livre", "roman", "ecrivain", "exposition", "musee", "festival", "theatre", "patrimoine", "artiste", "oeuvre"],
    hashtags: ["#Culture"],
  },
  {
    id: "divertissement", slug: "divertissement", label: "Divertissement", order: 10, active: true, icon: "tv", color: "#db2777", dailyTarget: 1,
    description: "Télévision, streaming, célébrités et jeux vidéo.",
    aliases: ["divertissement", "entertainment", "people", "tele", "television", "medias"],
    subcategories: [sub("television", "Télévision", ["a la tele", "ce soir a la tele", "ce soir a la television", "tf1", "france 2", "france 3", "m6", "arte", "canal+", "programme tele", "emission", "telerealite", "audiences"]), sub("streaming", "Streaming", ["netflix", "disney+", "prime video", "serie tele", "serie netflix", "saison", "streaming", "hbo"]), sub("celebrites", "Célébrités", ["star", "celebrite", "people", "icone", "s'eteint", "deces de l'acteur"]), sub("jeux-video", "Jeux vidéo", ["jeu video", "jeux video", "nintendo", "playstation", "xbox", "console"])],
    keywords: ["television", "a la tele", "programme", "emission", "saison 2", "nouvelle saison", "episode", "netflix", "streaming", "telerealite", "animateur", "audiences", "star", "celebrite", "jeu video", "nintendo", "playstation"],
    hashtags: ["#Divertissement"],
  },
  {
    id: "technologie", slug: "technologie", label: "Technologie", order: 11, active: true, icon: "cpu", color: "#4f46e5", dailyTarget: 1,
    description: "Intelligence artificielle, numérique, cybersécurité et innovation.",
    aliases: ["technologie", "tech", "technologies", "numerique", "high-tech", "digital"],
    subcategories: [sub("intelligence-artificielle", "Intelligence artificielle", ["intelligence artificielle", "ia", "chatgpt", "openai", "llm", "gemini", "claude", "mistral ai", "nvidia"]), sub("cybersecurite", "Cybersécurité", ["cyberattaque", "piratage", "hacker", "ransomware", "fuite de donnees", "cybersecurite"]), sub("innovation", "Innovation", ["innovation", "startup", "brevet", "prototype", "robot"])],
    keywords: ["intelligence artificielle", "numerique", "logiciel", "smartphone", "iphone", "android", "apple", "google", "microsoft", "meta", "openai", "chatgpt", "cyberattaque", "piratage", "startup", "data center", "puce", "semi-conducteur", "nvidia", "reseau social", "algorithme", "internet", "fuite de donnees", "cybersecurite", "antivirus", "hameconnage", "phishing", "logiciel malveillant", "qr code", "qr codes"],
    hashtags: ["#Tech", "#Technologie"],
  },
  {
    id: "science", slug: "science", label: "Science", order: 12, active: true, icon: "atom", color: "#0369a1", dailyTarget: 1,
    description: "Recherche, espace, découvertes et grandes questions scientifiques.",
    aliases: ["science", "sciences", "recherche", "espace"],
    subcategories: [sub("espace", "Espace", ["espace", "nasa", "esa", "fusee", "satellite", "astronaute", "planete", "lune", "mars", "spacex"]), sub("recherche", "Recherche", ["chercheurs", "etude", "decouverte", "publiee dans", "scientifiques", "laboratoire"])],
    keywords: ["scientifique", "scientifiques", "chercheurs", "etude", "decouverte", "recherche", "physique", "chimie", "biologie", "espace", "nasa", "fusee", "satellite", "astronomie", "fossile", "laboratoire", "gravite"],
    hashtags: ["#Science"],
  },
  {
    id: "sante", slug: "sante", label: "Santé", order: 13, active: true, icon: "heart-pulse", color: "#0f766e", dailyTarget: 1,
    description: "Médecine, hôpital, prévention et santé publique.",
    aliases: ["sante", "health", "medecine", "medical"],
    subcategories: [],
    keywords: ["sante", "medecin", "medecins", "hopital", "patients", "maladie", "virus", "epidemie", "vaccin", "traitement", "cancer", "medicament", "soins", "urgences", "sante publique", "ars", "oms"],
    hashtags: ["#Sante"],
  },
  {
    id: "environnement", slug: "environnement", label: "Environnement", order: 14, active: true, icon: "leaf", color: "#16a34a", dailyTarget: 1,
    description: "Climat, biodiversité, énergie et pollutions.",
    aliases: ["environnement", "climat", "ecologie", "planete", "environment"],
    subcategories: [sub("climat", "Climat", ["climat", "rechauffement", "canicule", "secheresse", "cop"]), sub("energie", "Énergie", ["energie", "nucleaire", "eolien", "solaire", "petrole", "gaz"]), sub("biodiversite", "Biodiversité", ["biodiversite", "espece", "faune", "flore", "ocean"])],
    keywords: ["climat", "rechauffement climatique", "environnement", "pollution", "biodiversite", "ecologie", "emissions", "co2", "energie renouvelable", "dechets", "recyclage", "inondation", "tempete", "secheresse", "canicule", "espece menacee"],
    hashtags: ["#Environnement", "#Climat"],
  },
  {
    id: "lifestyle", slug: "lifestyle", label: "Lifestyle", order: 15, active: true, icon: "sparkles", color: "#ea580c", dailyTarget: 0,
    description: "Consommation, gastronomie, voyage, mode et bien-être.",
    aliases: ["lifestyle", "mode de vie", "conso", "consommation", "gastronomie", "voyage"],
    subcategories: [sub("consommation", "Consommation", ["consommation", "bon plan", "soldes", "rappel produit"]), sub("gastronomie", "Gastronomie", ["recette", "restaurant", "chef", "gastronomie", "cuisine"]), sub("voyage", "Voyage", ["voyage", "vacances", "tourisme", "destination"])],
    keywords: ["recette", "cuisine", "restaurant", "gastronomie", "voyage", "vacances", "tourisme", "mode", "beaute", "bien-etre", "noel", "cadeau", "shopping", "loisirs", "jardinage"],
    hashtags: ["#Lifestyle"],
  },
];

/** Slugs publics retirés et leur nouvelle catégorie (redirections 301). */
export const LEGACY_SLUG_REDIRECTS: Record<string, CategoryId> = { tech: "technologie" };

export const CATEGORY_IDS = CATEGORY_REGISTRY.map((c) => c.id) as CategoryId[];

export function normalizeText(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
}

const byId = new Map(CATEGORY_REGISTRY.map((c) => [c.id, c]));

export function getCategory(id: string | null | undefined): CategoryDefinition | undefined {
  return id ? byId.get(id as CategoryId) : undefined;
}

export function isCategoryId(v: unknown): v is CategoryId {
  return typeof v === "string" && byId.has(v as CategoryId);
}

/**
 * Valeur héritée (slug, libellé, alias, casse ou accents différents) → identifiant officiel.
 * Retourne null si la valeur ne correspond à aucune catégorie (jamais de catégorie inventée).
 */
export function resolveCategory(raw: string | null | undefined): CategoryId | null {
  if (!raw) return null;
  const v = normalizeText(raw).replace(/_/g, "-");
  if (byId.has(v as CategoryId)) return v as CategoryId;
  if (LEGACY_SLUG_REDIRECTS[v]) return LEGACY_SLUG_REDIRECTS[v];
  for (const c of CATEGORY_REGISTRY) {
    if (normalizeText(c.label) === v || c.aliases.includes(v) || c.aliases.includes(v.replace(/-/g, " "))) return c.id;
  }
  return null;
}

export function categoryLabel(id: string | null | undefined): string {
  return getCategory(resolveCategory(id ?? "") ?? "")?.label ?? "Actualité";
}

export function categoryColor(id: string | null | undefined): string {
  return getCategory(resolveCategory(id ?? "") ?? "")?.color ?? "#1d4ed8";
}
