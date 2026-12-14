import type { Category } from "@/lib/types";
import { OFFICIAL_CATEGORIES } from "@/config/categories";

export const categories: Category[] = OFFICIAL_CATEGORIES.map((c) => ({
  slug: c.slug as Category["slug"],
  label: c.label,
  description: c.description,
}));

export function getCategory(slug: string) {
  return categories.find((category) => category.slug === slug);
}

/**
 * Rubriques affichées dans le header (barre ordinateur et menu mobile) :
 * les huit rubriques historiques, dans leur ordre d'origine. Les autres
 * catégories du registre restent accessibles par leur URL, le pied de page
 * et la page Actualités.
 */
const HEADER_CATEGORY_ITEMS: Array<{ slug: Category["slug"]; label: string }> = [
  { slug: "france" as Category["slug"], label: "France" },
  { slug: "international" as Category["slug"], label: "International" },
  { slug: "economie" as Category["slug"], label: "Économie" },
  { slug: "technologie" as Category["slug"], label: "Tech" },
  { slug: "sport" as Category["slug"], label: "Sport" },
  { slug: "politique" as Category["slug"], label: "Politique" },
  { slug: "science" as Category["slug"], label: "Science" },
  { slug: "culture" as Category["slug"], label: "Culture" },
];

export const headerCategories: Category[] = HEADER_CATEGORY_ITEMS.flatMap(({ slug, label }) => {
  const category = getCategory(slug);
  return category ? [{ ...category, label }] : [];
});
