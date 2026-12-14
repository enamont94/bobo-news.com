/**
 * Conférence de rédaction quotidienne, entièrement déterministe (aucun appel
 * LLM) : elle choisit les sujets du jour parmi les sujets RSS regroupés, les
 * range par format, garantit la diversité des rubriques, écarte les doublons
 * et signale ce qui exige un humain.
 *
 * Règle absolue : les tests produits, comparatifs et concours ne sont JAMAIS
 * rédigés automatiquement — ils supposent un test réel, des mesures ou un
 * règlement que l'automate ne peut pas inventer.
 */

import { resolveCategory } from "@bobo/categories";

export type EditorialFormat =
  | "actualite"
  | "culture"
  | "decryptage"
  | "tech"
  | "test-produit"
  | "comparatif"
  | "concours"
  | "pedagogique";

export const FORMAT_LABELS: Record<EditorialFormat, string> = {
  actualite: "Actualité prioritaire",
  culture: "Culture du quotidien",
  decryptage: "Décryptage",
  tech: "Tech",
  "test-produit": "Test produit",
  comparatif: "Comparatif",
  concours: "Concours",
  pedagogique: "Contenu pédagogique",
};

/** Formats qu'aucun automate ne doit rédiger seul. */
export const HUMAN_ONLY_FORMATS: ReadonlySet<EditorialFormat> = new Set(["test-produit", "comparatif", "concours"]);

export type Candidate = {
  id: string | number;
  title: string;
  category: string;
  sourceDomains: string[];
  publishedAt?: string | null;
};

export type PlannedSubject = Candidate & {
  format: EditorialFormat;
  priority: number;
  sourcing: "primaire" | "multi-sources" | "insuffisant";
  sensitive: boolean;
  requiresHuman: string | null;
  autoWritable: boolean;
};

export type ConferencePlan = {
  date: string;
  subjects: PlannedSubject[];
  rejected: Array<{ id: string | number; title: string; reason: string }>;
  byFormat: Partial<Record<EditorialFormat, number>>;
  byCategory: Record<string, number>;
};

export function normalizeTitle(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const STOP = new Set(["le", "la", "les", "de", "des", "du", "un", "une", "et", "a", "au", "aux", "en", "pour", "sur", "par", "dans", "avec", "qui", "que", "est", "son", "sa", "ses", "ce", "cette", "il", "elle", "l", "d", "s", "apres", "plus", "pas"]);

export function titleTokens(text: string): Set<string> {
  return new Set(normalizeTitle(text).split(" ").filter((word) => word.length > 2 && !STOP.has(word)));
}

/** Similarité de Jaccard entre deux titres (0 à 1). */
export function titleSimilarity(a: string, b: string) {
  const left = titleTokens(a);
  const right = titleTokens(b);
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const token of left) if (right.has(token)) shared++;
  return shared / (left.size + right.size - shared);
}

export const DUPLICATE_THRESHOLD = 0.5;

/** Au moins 3 mots significatifs communs : deux titres courts qui partagent
 * « Assemblée » et « débat » ne sont pas des doublons. */
export const MIN_SHARED_WORDS = 3;

function sharedWords(a: string, b: string) {
  const right = titleTokens(b);
  let shared = 0;
  for (const token of titleTokens(a)) if (right.has(token)) shared++;
  return shared;
}

export function findDuplicate(title: string, existing: string[], threshold = DUPLICATE_THRESHOLD): string | null {
  for (const other of existing) if (sharedWords(title, other) >= MIN_SHARED_WORDS && titleSimilarity(title, other) >= threshold) return other;
  return null;
}

const SENSITIVE = /\b(mort|morts|deces|decede|tue|tues|meurtre|assassinat|attentat|terroris\w*|suicide|viol|agression sexuelle|pedocriminel\w*|enfant\w* victime|otage\w*|guerre|massacre|genocide|proces|condamne\w*|mis en examen|garde a vue|accus\w*|election\w*|scrutin|sondage|vaccin\w*|cancer|epidemie|pandemie)\b/;

/** Sujet sensible : drame, justice, santé, élections → validation humaine. */
export function isSensitive(title: string) {
  return SENSITIVE.test(normalizeTitle(title));
}

const PRIMARY_DOMAINS = /(^|\.)(gouv\.fr|elysee\.fr|assemblee-nationale\.fr|senat\.fr|insee\.fr|europa\.eu|un\.org|who\.int|legifrance\.gouv\.fr|conseil-constitutionnel\.fr|banque-france\.fr|cnil\.fr|meteofrance\.com|data\.gouv\.fr|ecb\.europa\.eu|oecd\.org|imf\.org|esa\.int|nasa\.gov|cnrs\.fr|inserm\.fr|pasteur\.fr)$/;

export function sourcingLevel(domains: string[]): PlannedSubject["sourcing"] {
  const unique = [...new Set(domains.map((domain) => domain.toLowerCase().replace(/^www\./, "")).filter(Boolean))];
  if (unique.some((domain) => PRIMARY_DOMAINS.test(domain))) return "primaire";
  return unique.length >= 2 ? "multi-sources" : "insuffisant";
}

/** Format éditorial déduit du titre et de la rubrique, par mots-clés. */
export function detectFormat(title: string, category: string): EditorialFormat {
  const text = normalizeTitle(title);
  if (/\b(concours|jeu concours|a gagner|tirage au sort)\b/.test(text)) return "concours";
  if (/\b(comparatif|face a face|versus|vs|lequel choisir|quel \w+ choisir)\b/.test(text)) return "comparatif";
  if (/\b(test|on a teste|prise en main|avis complet|banc d essai)\b/.test(text)) return "test-produit";
  if (/\b(comment|qu est ce que|c est quoi|guide|tout savoir|explique|mode d emploi|lexique)\b/.test(text)) return "pedagogique";
  if (/\b(pourquoi|decryptage|analyse|enjeux|ce qu il faut retenir|ce que change|en clair|comprendre)\b/.test(text)) return "decryptage";
  // Catégorie (registre officiel) ≠ format : la catégorie oriente seulement le format par défaut.
  const cat = resolveCategory(category);
  if (cat === "technologie") return "tech";
  if (cat === "culture" || cat === "divertissement") return "culture";
  return "actualite";
}

/** Objectif quotidien par format (18 articles, un par heure de 6 h à 23 h). */
export const FORMAT_QUOTAS: Record<EditorialFormat, number> = {
  actualite: 8,
  culture: 3,
  decryptage: 2,
  tech: 2,
  pedagogique: 2,
  "test-produit": 1,
  comparatif: 1,
  concours: 1,
};

export const MAX_PER_CATEGORY = 4;

function freshness(publishedAt?: string | null, now = Date.now()) {
  const time = publishedAt ? Date.parse(publishedAt) : NaN;
  if (!Number.isFinite(time)) return 0;
  const hours = Math.max(0, (now - time) / 3_600_000);
  return Math.max(0, 24 - hours);
}

/**
 * Construit le plan du jour. `publishedTitles` sert à écarter les doublons
 * d'articles déjà publiés ; `now` rend la fonction testable.
 */
export function buildConference(candidates: Candidate[], publishedTitles: string[], options: { date: string; now?: number; size?: number } = { date: "" }): ConferencePlan {
  const now = options.now ?? Date.now();
  const size = options.size ?? 18;
  const rejected: ConferencePlan["rejected"] = [];
  const scored = candidates.map((candidate) => {
    const format = detectFormat(candidate.title, candidate.category);
    const sourcing = sourcingLevel(candidate.sourceDomains);
    const sources = new Set(candidate.sourceDomains).size;
    const priority = Math.round((sources * 10 + freshness(candidate.publishedAt, now) + (sourcing === "primaire" ? 15 : 0)) * 10) / 10;
    return { candidate, format, sourcing, priority };
  }).sort((a, b) => b.priority - a.priority);

  const kept: PlannedSubject[] = [];
  const keptTitles: string[] = [];
  const byFormat: Partial<Record<EditorialFormat, number>> = {};
  const byCategory: Record<string, number> = {};

  for (const { candidate, format, sourcing, priority } of scored) {
    if (kept.length >= size) break;
    const duplicate = findDuplicate(candidate.title, [...publishedTitles, ...keptTitles]);
    if (duplicate) { rejected.push({ id: candidate.id, title: candidate.title, reason: `Doublon de « ${duplicate} »` }); continue; }
    const category = candidate.category.toLowerCase();
    if ((byCategory[category] ?? 0) >= MAX_PER_CATEGORY) { rejected.push({ id: candidate.id, title: candidate.title, reason: `Rubrique ${category} déjà couverte (${MAX_PER_CATEGORY} max)` }); continue; }
    if ((byFormat[format] ?? 0) >= FORMAT_QUOTAS[format]) { rejected.push({ id: candidate.id, title: candidate.title, reason: `Quota du format ${FORMAT_LABELS[format]} atteint` }); continue; }
    const sensitive = isSensitive(candidate.title);
    const requiresHuman = HUMAN_ONLY_FORMATS.has(format)
      ? "Format réservé à la rédaction : test réel, mesures ou règlement requis"
      : sensitive ? "Sujet sensible : validation humaine avant publication"
      : sourcing === "insuffisant" ? "Une seule source : trouver une seconde source ou une source primaire"
      : null;
    kept.push({ ...candidate, format, priority, sourcing, sensitive, requiresHuman, autoWritable: requiresHuman === null });
    keptTitles.push(candidate.title);
    byFormat[format] = (byFormat[format] ?? 0) + 1;
    byCategory[category] = (byCategory[category] ?? 0) + 1;
  }
  return { date: options.date, subjects: kept, rejected, byFormat, byCategory };
}
