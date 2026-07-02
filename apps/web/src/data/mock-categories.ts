import type { Category } from "@/lib/types";

export const categories: Category[] = [
  {
    slug: "france",
    label: "France",
    description: "Politique, société, économie, justice et faits divers.",
  },
  {
    slug: "international",
    label: "International",
    description: "Les événements majeurs et leurs conséquences dans le monde.",
  },
  {
    slug: "tech",
    label: "Tech",
    description: "Innovation, plateformes, cybersécurité et économie numérique.",
  },
  {
    slug: "sport",
    label: "Sport",
    description: "Compétitions, résultats importants et grands événements.",
  },
  {
    slug: "politique",
    label: "Politique",
    description: "Institutions, partis, décisions publiques et campagnes.",
  },
  {
    slug: "science",
    label: "Science",
    description: "Recherche, climat, santé, espace et découvertes.",
  },
  {
    slug: "culture",
    label: "Culture",
    description: "Cinéma, musique, littérature, festivals et patrimoine.",
  },
];

export function getCategory(slug: string) {
  return categories.find((category) => category.slug === slug);
}
