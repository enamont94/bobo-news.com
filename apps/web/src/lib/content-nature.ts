/**
 * Nature éditoriale d'un contenu, déduite de règles fixes (titre et mots-clés) :
 * le lecteur doit toujours distinguer information, explication, opinion et
 * contenu sponsorisé. « actualite » n'affiche pas d'étiquette.
 */
export type ContentNature = "actualite" | "pedagogique" | "decryptage" | "opinion" | "sponsorise";

export const CONTENT_NATURE_LABELS: Record<Exclude<ContentNature, "actualite">, string> = {
  pedagogique: "Explication",
  decryptage: "Décryptage",
  opinion: "Opinion",
  sponsorise: "Contenu sponsorisé",
};

function normalize(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function detectContentNature(input: { title: string; tags?: string[] | null; badge?: string | null }): ContentNature {
  const text = normalize(`${input.title} ${(input.tags ?? []).join(" ")} ${input.badge ?? ""}`);
  if (/\b(sponsorise|sponsored|partenariat|publi[- ]?redactionnel|contenu de marque|en partenariat avec)\b/.test(text)) return "sponsorise";
  if (/\b(tribune|edito|editorial|opinion|chronique|point de vue|billet)\b/.test(text)) return "opinion";
  if (/\b(pourquoi|decryptage|analyse|enjeux|ce qu il faut retenir|ce que change|comprendre)\b/.test(text)) return "decryptage";
  if (/\b(comment|qu est ce que|c est quoi|guide|tout savoir|mode d emploi|lexique)\b/.test(text)) return "pedagogique";
  return "actualite";
}
