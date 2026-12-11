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
export const BRAND_LAYOUT = { logoLeft: 26, logoTop: 30, categoryRight: 26, categoryTop: 37 } as const;

const ALIASES: Record<string, string> = {
  france: "france", international: "international", monde: "international", politique: "politique",
  tech: "tech", technologie: "tech", technologies: "tech", numerique: "tech", sport: "sport", sports: "sport",
  science: "science", sciences: "science", culture: "culture", economie: "economie", eco: "economie",
  societe: "societe", sante: "sante", environnement: "environnement", planete: "environnement",
};

/** Rubrique (libellé ou slug, casse et accents indifférents) → pastille. */
export function brandCategorySlug(category: string | null | undefined): string {
  const key = (category ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  return ALIASES[key] ?? "actualite";
}
