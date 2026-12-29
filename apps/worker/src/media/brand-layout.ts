import { resolveCategory, type CategoryId } from "@bobo/categories";
/**
 * Mise en page de la signature graphique Bobo News, commune aux photos
 * (Cloudflare Images, Worker) et au marquage rétroactif hors ligne
 * (scripts/brand-existing-photos.py) : visuel 1200×675, logo en haut à gauche,
 * rubrique en haut à droite. Les pastilles PNG incluent 10 px de marge
 * transparente (ombre portée) : bord visible à 36 px des côtés, 40 px du haut,
 * zone conservée par les recadrages 1.91:1 (Facebook, LinkedIn) et 2:1 (X).
 */
export const BRAND_VERSION = "v1";
export const BRAND_WIDTH = 1200;
export const BRAND_HEIGHT = 675;
/** Photos : signature en bas, car les visages sont presque toujours dans la moitié haute (le logo cachait un réalisateur le 29/12/2026). */
export const PHOTO_BRAND = { logoLeft: 26, logoBottom: 26, categoryRight: 26, categoryBottom: 33 } as const;
export const BRAND_LAYOUT = { logoLeft: 26, logoTop: 30, categoryRight: 26, categoryTop: 37 } as const;

/** Rubrique (libellé, slug ou alias hérité, casse et accents indifférents) → pastille officielle. */
export function brandCategorySlug(category: string | null | undefined): string {
  return resolveCategory(category ?? "") ?? "actualite";
}

/**
 * Catégorie officielle → famille visuelle des banques d'images historiques (7 thèmes).
 * Sert uniquement aux recherches de photos de repli, jamais à l'affichage.
 */
const THEME_FAMILY: Record<CategoryId, string> = {
  france: "france", international: "international", politique: "politique", economie: "france", societe: "france",
  "faits-divers": "france", justice: "france", sport: "sport", culture: "culture", divertissement: "culture",
  technologie: "tech", science: "science", sante: "science", environnement: "science", lifestyle: "culture",
};
export function mediaThemeKey(category: string | null | undefined): string {
  const id = resolveCategory(category ?? "");
  return id ? THEME_FAMILY[id] : String(category ?? "").toLowerCase();
}
