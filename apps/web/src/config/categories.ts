/**
 * Catégories du site : vue directe sur le registre officiel partagé (@bobo/categories).
 * Aucune liste locale : site, Worker, Studio et réseaux sociaux lisent la même source.
 */
import {
  CATEGORY_REGISTRY,
  LEGACY_SLUG_REDIRECTS,
  classifyArticle,
  getCategory,
  resolveCategory,
  type CategoryDefinition as RegistryCategory,
  type CategoryId,
} from "@bobo/categories";

export type CategoryDefinition = RegistryCategory;
export type OfficialCategorySlug = CategoryId;

/** Catégories actives, dans l'ordre d'affichage. */
export const OFFICIAL_CATEGORIES: readonly CategoryDefinition[] = CATEGORY_REGISTRY.filter((c) => c.active).sort((a, b) => a.order - b.order);

export const OFFICIAL_CATEGORY_SLUGS: readonly OfficialCategorySlug[] = OFFICIAL_CATEGORIES.map((c) => c.slug);

/** Anciens slugs publics → slug officiel (redirection 301). */
export const LEGACY_CATEGORY_REDIRECTS = LEGACY_SLUG_REDIRECTS;

export function isValidCategory(slug: string): slug is OfficialCategorySlug {
  return OFFICIAL_CATEGORY_SLUGS.includes(slug as OfficialCategorySlug);
}

export function getCategoryBySlug(slug: string): CategoryDefinition | undefined {
  const def = getCategory(slug);
  return def?.active ? def : undefined;
}

export function getCategoryLabel(slug: string): string {
  return getCategory(resolveCategory(slug) ?? "")?.label ?? slug;
}

export function getCategoryDescription(slug: string): string {
  return getCategory(resolveCategory(slug) ?? "")?.description ?? "";
}

export function getCategoryColor(slug: string): string {
  return getCategory(resolveCategory(slug) ?? "")?.color ?? "#1d4ed8";
}

/** Valeur quelconque (libellé, ancien slug, alias) → slug officiel ; repli « international ». */
export function normalizeCategorySlug(value?: string | null): OfficialCategorySlug {
  return resolveCategory(value ?? "") ?? "international";
}

/** Contrôle de cohérence d'une catégorie avec le contenu (moteur de classification central). */
export function validateCategoryAssignment(assignedCategory: string, title: string, content: string): { valid: boolean; suggestedCategory?: OfficialCategorySlug; reason?: string } {
  const c = classifyArticle({ title, content, hint: assignedCategory });
  const assigned = resolveCategory(assignedCategory);
  if (!assigned) return { valid: false, suggestedCategory: c.category, reason: `« ${assignedCategory} » n'est pas une catégorie officielle.` };
  if (!c.review && c.category !== assigned && c.confidence >= 0.65) return { valid: false, suggestedCategory: c.category, reason: c.reason };
  return { valid: true };
}
