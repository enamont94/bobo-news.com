"use client";

import { BookOpen, FilePlus2, Files, Headphones, ImagePlus, LayoutDashboard, ListChecks, Newspaper, PenLine, Send, Share2, Sparkles, Users } from "lucide-react";
import { OnboardingTour, type TourStep } from "./onboarding-tour";

const ADMIN_STEPS: TourStep[] = [
  {
    icon: LayoutDashboard,
    title: "Bienvenue dans l’administration de Bobo News",
    text: "En deux minutes, voici où tout se trouve. Vous pourrez revoir cette visite à tout moment depuis la page « Guide ».",
    points: ["Le menu à gauche (ou en bas sur mobile) mène à chaque espace.", "Chaque page commence par une phrase qui explique à quoi elle sert."],
  },
  {
    icon: Newspaper,
    title: "Les articles se publient tout seuls… sous contrôle",
    text: "La rédaction automatique repère l’actualité, rédige, fait relire par une seconde IA, puis publie à rythme régulier. Vous gardez la main.",
    points: ["Éditorial : brouillons prêts, articles à réécrire, articles par rubrique.", "Articles : la liste complète, avec recherche, modification et dépublication."],
    link: { href: "/admin/editorial", label: "Ouvrir l’Éditorial" },
  },
  {
    icon: Users,
    title: "Vos rédacteurs",
    text: "Créez un compte pour chaque rédacteur : il écrit dans son propre espace et vous envoie ses articles en relecture.",
    points: ["Rédacteurs : créer un compte, changer un mot de passe, voir les vues de chacun.", "Rédaction : relire, publier ou demander des corrections."],
    link: { href: "/admin/redacteurs", label: "Créer un compte rédacteur" },
  },
  {
    icon: Headphones,
    title: "Les podcasts",
    text: "Ajoutez un épisode avec un fichier audio ou un lien YouTube, Spotify, Deezer… Un clic sur « Publier » et la page Podcasts du site est à jour.",
    link: { href: "/admin/podcasts", label: "Ajouter un épisode" },
  },
  {
    icon: Share2,
    title: "De beaux aperçus quand on partage un lien",
    text: "Chaque article et épisode a déjà une image de partage soignée. Vous pouvez la changer, ainsi que le titre et la description, et voir l’aperçu avant d’enregistrer.",
    points: ["Dans un article : panneau « Partage et référencement ».", "Diffusion : textes prêts à publier pour chaque réseau social."],
  },
  {
    icon: Sparkles,
    title: "Le Pilotage : vos chiffres, analysés par l’IA",
    text: "Lancez une analyse : l’IA lit vos chiffres et propose des actions. Pour chacune, répondez simplement Oui (elle s’applique) ou Non.",
    points: ["Rien ne s’applique sans votre « Oui ».", "L’IA ne peut faire que des actions sûres : titre de partage, nouvel article, publication des brouillons prêts."],
    link: { href: "/admin/pilotage", label: "Ouvrir le Pilotage" },
  },
  {
    icon: ListChecks,
    title: "Votre liste de démarrage",
    text: "La page « Guide » suit vos premiers pas : elle se coche toute seule à mesure que vous avancez, et répond aux questions courantes.",
    link: { href: "/admin/guide", label: "Voir le Guide" },
  },
];

const WRITER_STEPS: TourStep[] = [
  {
    icon: PenLine,
    title: "Bienvenue dans votre espace rédacteur",
    text: "Ici, vous écrivez vos articles pour Bobo News. La rédaction en chef les relit avant qu’ils ne soient publiés sur le site.",
  },
  {
    icon: FilePlus2,
    title: "1. Créez un article",
    text: "Cliquez sur « Nouvel article ». Tout ce que vous écrivez est enregistré automatiquement : vous pouvez fermer et revenir plus tard.",
  },
  {
    icon: BookOpen,
    title: "2. Écrivez comme un journaliste",
    text: "Pour être relu, un article a besoin de :",
    points: [
      "un titre précis d’au moins 15 caractères ;",
      "un chapô (le résumé sous le titre) d’au moins 60 caractères ;",
      "un texte d’au moins 5 000 caractères, en paragraphes clairs ;",
      "des sources citées et aucun fait ou citation inventé.",
    ],
  },
  {
    icon: ImagePlus,
    title: "3. Ajoutez une photo (et une vidéo si vous voulez)",
    text: "La photo principale est obligatoire, avec son crédit (le nom du photographe ou de la source). La vidéo est facultative : fichier ou lien YouTube.",
  },
  {
    icon: Send,
    title: "4. Envoyez en relecture",
    text: "Quand la liste de vérification est au vert, cliquez sur « Envoyer en relecture ». L’article n’est plus modifiable pendant la relecture.",
  },
  {
    icon: Files,
    title: "5. Suivez vos articles",
    text: "Sur votre tableau de bord, chaque article affiche son statut :",
    points: [
      "Brouillon : en cours d’écriture.",
      "En relecture : envoyé, en attente de décision.",
      "Modifications demandées : lisez la note, corrigez, renvoyez.",
      "Publié : en ligne sur bobo-news.com.",
    ],
  },
];

export function AdminTour() {
  return <OnboardingTour storageKey="bobo-tour-admin-v1" steps={ADMIN_STEPS} label="Visite guidée" />;
}

export function WriterTour() {
  return <OnboardingTour storageKey="bobo-tour-redacteur-v1" steps={WRITER_STEPS} label="Prise en main" />;
}
