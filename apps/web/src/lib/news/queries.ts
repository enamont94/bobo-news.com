import type { NewsCategorySlug, NewsQuery } from "./types";

export const NEWS_CATEGORIES: Array<{ slug: NewsCategorySlug; label: string; query: string }> = [
  { slug: "a-la-une", label: "À la une", query: "actualités France monde aujourd'hui" },
  { slug: "france", label: "France", query: "actualités France aujourd'hui" },
  { slug: "international", label: "International", query: "actualités internationales aujourd'hui" },
  { slug: "politique", label: "Politique", query: "actualités politiques France aujourd'hui" },
  { slug: "economie", label: "Économie", query: "actualités économie entreprises marchés aujourd'hui" },
  { slug: "technologie", label: "Technologie", query: "actualités technologie intelligence artificielle cybersécurité" },
  { slug: "sport", label: "Sport", query: "actualités sport aujourd'hui" },
  { slug: "culture", label: "Culture", query: "actualités culture cinéma musique aujourd'hui" },
  { slug: "sante", label: "Santé", query: "actualités santé médecine aujourd'hui" },
];

const DEFAULT_CATEGORY_QUERY = "dernières actualités France international";

// Termes à exclure systématiquement pour éviter les résultats hors sujet
// liés au nom du site (bobo / Bobo News).
export const NEWS_EXCLUDE_TERMS = [
  "Bobobo",
  "Bobo-Dioulasso",
  '"Jake Bobo"',
  '"Mike Bobo"',
  '"Kylan Bobo"',
];

export function getCategoryLabel(slug: NewsCategorySlug): string {
  return NEWS_CATEGORIES.find((c) => c.slug === slug)?.label ?? slug;
}

// Construit la requête envoyée à Google Programmable Search.
// N'injecte JAMAIS le nom du site ("bobo", "bobo-news", etc.).
export function buildEditorialQuery(category: NewsCategorySlug): NewsQuery {
  const definition = NEWS_CATEGORIES.find((c) => c.slug === category);
  const query = definition?.query ?? DEFAULT_CATEGORY_QUERY;
  const isFrontPage = category === "a-la-une";

  return {
    category,
    query,
    excludeTerms: NEWS_EXCLUDE_TERMS,
    // À la une : on élargit la fraîcheur aux 7 derniers jours ; pour les
    // rubriques, on privilégie les dernières 24 heures pour un flux récent.
    dateRestrict: isFrontPage ? "w1" : "d1",
  };
}

// Construit la requête quand l'utilisateur saisit sa propre recherche.
// On n'ajoute jamais "bobo" ni le nom du domaine ; on se contente d'un
// préfixe éditorial "actualités" pour rester dans le champ de l'actualité.
export function buildUserQuery(rawQuery: string, category?: NewsCategorySlug): NewsQuery {
  const trimmed = rawQuery.trim();
  const editorial = category && category !== "a-la-une" ? buildEditorialQuery(category) : null;
  const baseQuery = editorial && editorial.query !== DEFAULT_CATEGORY_QUERY
    ? `${editorial.query} ${trimmed}`
    : `actualités ${trimmed}`;

  return {
    category: category ?? "a-la-une",
    query: baseQuery,
    excludeTerms: NEWS_EXCLUDE_TERMS,
    dateRestrict: "w1",
  };
}

// Concatène la requête finale avec les termes négatifs, au format attendu par
// l'API Google Custom Search.
export function serializeQuery(query: NewsQuery): string {
  const negatives = query.excludeTerms.map((term) => `-${term}`).join(" ");
  return `${query.query} ${negatives}`.trim();
}