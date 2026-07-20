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
