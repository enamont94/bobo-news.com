/**
 * Migration des catégories héritées vers le registre officiel.
 *
 * Règle prudente : la catégorie héritée est convertie (libellé/slug/alias → identifiant officiel).
 * Un article n'est reclassé que si le moteur est nettement plus sûr d'une autre catégorie
 * (confiance ≥ 0,65, score au moins double, signal présent dans le titre ou le chapô) : par exemple un
 * article « Science » qui traite d'un médicament passe en Santé. Sans signal net, l'héritage
 * est conservé ; une valeur inconnue sans signal est classée puis marquée « à vérifier ».
 */
import { classifyArticle, type Classification } from "./classify";
import { resolveCategory, type CategoryId } from "./registry";

export interface MigrationInput {
  id: string;
  legacy: string | null;
  title: string;
  excerpt?: string | null;
  content?: string | null;
}

export interface MigrationDecision {
  id: string;
  legacy: string | null;
  /** Catégorie héritée convertie (null si inconnue). */
  mapped: CategoryId | null;
  category: CategoryId;
  subcategory: string | null;
  confidence: number;
  review: boolean;
  action: "keep" | "rename" | "reclassify" | "assign";
  reason: string;
}

export function migrateCategory(input: MigrationInput): MigrationDecision {
  const mapped = resolveCategory(input.legacy);
  const c: Classification = classifyArticle({ title: input.title, excerpt: input.excerpt, content: input.content });
  const legacyScore = mapped ? c.scores[mapped] ?? 0 : 0;
  const best = c.scores[c.category] ?? 0;
  const base = { id: input.id, legacy: input.legacy, mapped };
  if (!mapped) {
    return { ...base, category: c.category, subcategory: c.subcategories[0] ?? null, confidence: c.confidence, review: true, action: "assign", reason: `Catégorie inconnue « ${input.legacy ?? "∅"} » : ${c.reason}` };
  }
  // Reclassement seulement sur un signal net porté par le titre/chapô, jamais vers « France » ni
  // « International » (rubriques de localisation : un article culturel à l'étranger reste culturel) : dans le doute, l'héritage est conservé.
  const head = c.headScores[c.category] ?? 0;
  const legacyHead = mapped ? c.headScores[mapped] ?? 0 : 0;
  if (c.category !== mapped && c.category !== "france" && c.category !== "international" && c.confidence >= 0.65 && best >= Math.max(6, legacyScore * 2) && head >= 3 && head > legacyHead * 1.5) {
    return { ...base, category: c.category, subcategory: c.subcategories[0] ?? null, confidence: c.confidence, review: false, action: "reclassify", reason: c.reason };
  }
  const subs = classifyArticle({ title: input.title, excerpt: input.excerpt, content: input.content, hint: mapped });
  const sub = subs.category === mapped ? subs.subcategories[0] ?? null : null;
  const exact = input.legacy === mapped;
  return {
    ...base,
    category: mapped,
    subcategory: sub,
    confidence: Math.max(0.6, subs.category === mapped ? subs.confidence : 0.6),
    review: false,
    action: exact ? "keep" : "rename",
    reason: exact ? "Catégorie déjà conforme" : `« ${input.legacy} » → ${mapped}`,
  };
}
