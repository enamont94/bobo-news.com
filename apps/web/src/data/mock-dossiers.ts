import type { CategorySlug, Dossier } from "@/lib/types";

export const dossiers: Dossier[] = [
  {
    id: "dos-001",
    title: "Immigration en France",
    description: "Décryptages, chiffres et témoignages sur un sujet au coeur du débat.",
    category: "france",
  },
  {
    id: "dos-002",
    title: "Pouvoir d'achat",
    description: "Salaires, prix, consommation : où en sont les Français ?",
    category: "france",
  },
  {
    id: "dos-003",
    title: "Transition écologique",
    description: "Énergies, transports, agriculture : les défis de demain.",
    category: "science",
  },
  {
    id: "dos-004",
    title: "Grandes affaires judiciaires",
    description: "Retour sur les procès et affaires qui ont marqué la France.",
    category: "politique",
  },
];

export const categoryDossiers: Record<CategorySlug, Dossier[]> = {
  france: [
    { id: "france-societe", title: "Société", description: "Vie quotidienne, faits de société et évolutions du pays.", category: "france" },
    { id: "france-pouvoir-achat", title: "Pouvoir d'achat", description: "Prix, salaires, consommation et arbitrages des ménages.", category: "france" },
    { id: "france-justice", title: "Justice", description: "Affaires, décisions et enjeux judiciaires nationaux.", category: "france" },
    { id: "france-education", title: "Éducation", description: "École, université, réformes et conditions d'enseignement.", category: "france" },
  ],
  international: [
    { id: "international-europe", title: "Europe", description: "Institutions, diplomatie et actualité des pays européens.", category: "international" },
    { id: "international-afrique", title: "Afrique", description: "Politique, économie et sociétés du continent africain.", category: "international" },
    { id: "international-moyen-orient", title: "Moyen-Orient", description: "Conflits, diplomatie et équilibres régionaux.", category: "international" },
    { id: "international-ameriques", title: "Amériques", description: "États-Unis, Amérique latine et dynamiques continentales.", category: "international" },
  ],
  tech: [
    { id: "tech-ia", title: "Intelligence artificielle", description: "Modèles, usages, régulation et impacts économiques.", category: "tech" },
    { id: "tech-cybersecurite", title: "Cybersécurité", description: "Menaces, protections et incidents numériques majeurs.", category: "tech" },
    { id: "tech-startups", title: "Startups", description: "Financements, innovations et nouveaux acteurs du numérique.", category: "tech" },
    { id: "tech-numerique", title: "Numérique", description: "Plateformes, réseaux sociaux, logiciels et usages connectés.", category: "tech" },
  ],
  sport: [
    { id: "sport-football", title: "Football", description: "Championnats, sélections, mercato et grandes compétitions.", category: "sport" },
    { id: "sport-cyclisme", title: "Cyclisme", description: "Grands tours, classiques et performances françaises.", category: "sport" },
    { id: "sport-tennis", title: "Tennis", description: "Tournois, classements et parcours des meilleurs joueurs.", category: "sport" },
    { id: "sport-competitions", title: "Compétitions internationales", description: "Événements mondiaux, Jeux et rendez-vous majeurs.", category: "sport" },
  ],
  politique: [
    { id: "politique-gouvernement", title: "Gouvernement", description: "Arbitrages, annonces et action de l'exécutif.", category: "politique" },
    { id: "politique-parlement", title: "Parlement", description: "Débats, textes de loi et rapports de force à l'Assemblée.", category: "politique" },
    { id: "politique-elections", title: "Élections", description: "Scrutins, campagnes, sondages et dynamiques locales.", category: "politique" },
    { id: "politique-partis", title: "Partis", description: "Stratégies, alliances et recompositions politiques.", category: "politique" },
  ],
  science: [
    { id: "science-espace", title: "Espace", description: "Astronomie, missions spatiales et découvertes lointaines.", category: "science" },
    { id: "science-sante", title: "Santé", description: "Recherche médicale, prévention et santé publique.", category: "science" },
    { id: "science-climat", title: "Climat", description: "Données, impacts et adaptation face aux changements climatiques.", category: "science" },
    { id: "science-recherche", title: "Recherche", description: "Laboratoires, publications et avancées scientifiques.", category: "science" },
  ],
  culture: [
    { id: "culture-cinema", title: "Cinéma", description: "Sorties, festivals, box-office et grands auteurs.", category: "culture" },
    { id: "culture-musique", title: "Musique", description: "Albums, scènes, festivals et industrie musicale.", category: "culture" },
    { id: "culture-livres", title: "Livres", description: "Romans, essais, prix littéraires et débats d'idées.", category: "culture" },
    { id: "culture-series", title: "Séries", description: "Nouveautés, plateformes et productions marquantes.", category: "culture" },
  ],
};

export function getCategoryDossiers(category: CategorySlug) {
  return categoryDossiers[category] ?? dossiers.filter((dossier) => dossier.category === category).slice(0, 4);
}
