import type { CategorySlug } from "@/lib/types";

export interface CategoryDefinition {
  id: CategorySlug;
  label: string;
  slug: CategorySlug;
  description: string;
  aliases: string[];
}

export const OFFICIAL_CATEGORIES: CategoryDefinition[] = [
  {
    id: "france",
    label: "France",
    slug: "france",
    description: "Politique, société, économie, justice et faits divers en France.",
    aliases: ["france", "français", "francais", "hexagone", "paris", "lyon", "marseille"],
  },
  {
    id: "international",
    label: "International",
    slug: "international",
    description: "Les événements majeurs et leurs conséquences dans le monde.",
    aliases: ["international", "monde", "étranger", "etranger", "europe", "usa", "chine", "russie"],
  },
  {
    id: "economie",
    label: "Économie",
    slug: "economie",
    description: "Entreprises, emploi, pouvoir d’achat et marchés en France et dans le monde.",
    aliases: ["economie", "économie", "finance", "inflation", "bourse"],
  },
  {
    id: "tech",
    label: "Tech",
    slug: "tech",
    description: "Innovation, plateformes, cybersécurité et économie numérique.",
    aliases: ["tech", "technologie", "technologies", "numérique", "numerique", "ia", "intelligence artificielle", "logiciel", "smartphone", "cyber"],
  },
  {
    id: "sport",
    label: "Sport",
    slug: "sport",
    description: "Compétitions, résultats importants et grands événements sportifs.",
    aliases: ["sport", "football", "rugby", "tennis", "basket", "cyclisme", "jeux olympiques", "ligue 1", "champions"],
  },
  {
    id: "politique",
    label: "Politique",
    slug: "politique",
    description: "Institutions, partis, décisions publiques et campagnes.",
    aliases: ["politique", "gouvernement", "président", "president", "assemblée", "assemblee", "sénat", "senat", "loi", "vote", "élection", "election", "parti", "ministre"],
  },
  {
    id: "science",
    label: "Science",
    slug: "science",
    description: "Recherche, climat, santé, espace et découvertes.",
    aliases: ["science", "recherche", "étude", "etude", "médecine", "medecine", "santé", "sante", "climat", "espace", "nasa", "biologie", "physique"],
  },
  {
    id: "culture",
    label: "Culture",
    slug: "culture",
    description: "Cinéma, musique, littérature, festivals et patrimoine.",
    aliases: ["culture", "cinéma", "cinema", "musique", "livre", "théâtre", "theatre", "exposition", "festival", "art", "série", "serie", "acteur", "film"],
  },
] as const;

export type OfficialCategorySlug = (typeof OFFICIAL_CATEGORIES)[number]["slug"];

export const OFFICIAL_CATEGORY_SLUGS: readonly OfficialCategorySlug[] = OFFICIAL_CATEGORIES.map((c) => c.slug);

export function isValidCategory(slug: string): slug is OfficialCategorySlug {
  return OFFICIAL_CATEGORY_SLUGS.includes(slug as OfficialCategorySlug);
}

export function getCategoryBySlug(slug: string): CategoryDefinition | undefined {
  return OFFICIAL_CATEGORIES.find((c) => c.slug === slug);
}

export function getCategoryLabel(slug: string): string {
  return getCategoryBySlug(slug)?.label ?? slug;
}

export function getCategoryDescription(slug: string): string {
  return getCategoryBySlug(slug)?.description ?? "";
}

/**
 * Normalize a category string to an official category slug.
 * Handles aliases, case-insensitive matching, and common misspellings.
 */
export function normalizeCategorySlug(value?: string): OfficialCategorySlug {
  if (!value) return "international";

  const cleaned = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  // Exact match
  const exactMatch = OFFICIAL_CATEGORIES.find((c) => c.slug === cleaned);
  if (exactMatch) return exactMatch.slug;

  // Label match (case-insensitive)
  const labelMatch = OFFICIAL_CATEGORIES.find((c) => c.label.toLowerCase() === cleaned);
  if (labelMatch) return labelMatch.slug;

  // Alias match
  for (const category of OFFICIAL_CATEGORIES) {
    if (category.aliases.some((alias) => alias.toLowerCase() === cleaned)) {
      return category.slug;
    }
  }

  // Partial match in aliases
  for (const category of OFFICIAL_CATEGORIES) {
    if (category.aliases.some((alias) => cleaned.includes(alias.toLowerCase()) || alias.toLowerCase().includes(cleaned))) {
      return category.slug;
    }
  }

  return "international";
}

/**
 * Map old/divergent category names to official ones.
 */
export function mapLegacyCategory(category: string): OfficialCategorySlug {
  const legacyMap: Record<string, OfficialCategorySlug> = {
    "economie": "economie",
    "économie": "economie",
    "technologie": "tech",
    "sante": "science",
    "santé": "science",
    "a-la-une": "international",
    "à-la-une": "international",
  };

  const normalized = category.toLowerCase().trim();
  if (legacyMap[normalized]) return legacyMap[normalized];

  return normalizeCategorySlug(category);
}

/**
 * Category rules for AI classification validation.
 * Maps content signals to expected categories.
 */
export const CATEGORY_VALIDATION_RULES: Array<{ keywords: string[]; category: OfficialCategorySlug }> = [
  { keywords: ["acteur", "film", "cinéma", "cinema", "série", "serie", "livre", "musique", "théâtre", "theatre", "festival", "exposition", "chanson", "album", "réalisateur"], category: "culture" },
  { keywords: ["logiciel", "smartphone", "cybersécurité", "cybersecurite", "numérique", "numerique", "intelligence artificielle", "blockchain", "startup", "application", "réseau social"], category: "tech" },
  { keywords: ["étude", "etude", "recherche scientifique", "espace", "nasa", "biologie", "physique", "chimie", "climat", "vaccin", "traitement", "découverte"], category: "science" },
  { keywords: ["élection", "election", "gouvernement", "parlement", "parti politique", "vote", "loi", "budget", "ministre", "président", "premier ministre"], category: "politique" },
  { keywords: ["compétition", "competition", "joueur", "club", "match", "championnat", "coupe", "ligue", "entraînement", "blessure", "transfert"], category: "sport" },
];

/**
 * Validate if a category assignment is consistent with content signals.
 * Returns the most appropriate category based on keywords.
 */
export function validateCategoryAssignment(
  assignedCategory: string,
  title: string,
  content: string,
): { valid: boolean; suggestedCategory?: OfficialCategorySlug; reason?: string } {
  const text = `${title} ${content}`.toLowerCase();

  for (const rule of CATEGORY_VALIDATION_RULES) {
    const matchCount = rule.keywords.filter((kw) => text.includes(kw.toLowerCase())).length;
    if (matchCount >= 2 && rule.category !== normalizeCategorySlug(assignedCategory)) {
      return {
        valid: false,
        suggestedCategory: rule.category,
        reason: `Le contenu contient ${matchCount} signaux pour la catégorie "${rule.category}" mais est classé en "${assignedCategory}".`,
      };
    }
  }

  return { valid: true };
}
