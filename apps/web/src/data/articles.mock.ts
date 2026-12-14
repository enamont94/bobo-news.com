import type { Article } from "@/lib/types";
import { calculateReadingTime } from "@/lib/article-utils";
import { articleLongForm } from "@/data/articles-content";
import { generatedArticles } from "@/data/articles.generated";

const baseArticles: Article[] = [
  {
    id: "art-001",
    title: "L'OTAN acte une hausse progressive des dépenses de défense",
    slug: "otan-hausse-depenses-defense",
    excerpt: "Les membres de l'Alliance fixent une trajectoire commune, dans un contexte de tensions durables en Europe.",
    chapo:
      "Réunis en sommet, les pays membres de l'OTAN ont validé le principe d'un effort budgétaire renforcé pour les prochaines années.",
    content: "La décision intervient dans un climat stratégique marqué par la guerre en Ukraine et par la volonté des alliés européens de renforcer leurs capacités militaires.\n\nLe sujet reste sensible pour plusieurs gouvernements, qui doivent concilier dépenses de défense, contraintes budgétaires et priorités sociales.\n\nLes Etats membres se sont accordés sur une trajectoire de hausse progressive.\n\nLa mise en oeuvre dépendra des calendriers budgétaires nationaux.\n\nLes capacités industrielles de défense font partie des points de suivi identifiés.\n\nL'OTAN confirme une priorité stratégique de long terme.\n\nLes engagements annoncés devront encore être traduits dans les budgets nationaux.",
    sections: {
      context: "La décision intervient dans un climat stratégique marqué par la guerre en Ukraine et par la volonté des alliés européens de renforcer leurs capacités militaires. Le sujet reste sensible pour plusieurs gouvernements, qui doivent concilier dépenses de défense, contraintes budgétaires et priorités sociales.",
      facts: ["Les Etats membres se sont accordés sur une trajectoire de hausse progressive.", "La mise en oeuvre dépendra des calendriers budgétaires nationaux.", "Les capacités industrielles de défense font partie des points de suivi identifiés."],
      takeaway: ["L'OTAN confirme une priorité stratégique de long terme.", "Les engagements annoncés devront encore être traduits dans les budgets nationaux."],
    },
    category: "international",
    status: "published",
    score: 94,
    sourceName: "Agences internationales",
    sourceDisplay: "discreet",
    imageAlt: "Salle de sommet international avec drapeaux",
    publishedAt: "2026-07-02T10:45:00+02:00",
    readingTime: 4,
    badge: "Analyse",
    tags: ["OTAN", "Défense", "Europe"],
    relatedArticles: ["ukraine-frappes-kyiv-secours", "budget-2026-arbitrages-bercy"],
  },
  {
    id: "art-002",
    title: "Retraites : l'exécutif ouvre une nouvelle phase de concertation",
    slug: "retraites-concertation-partenaires-sociaux",
    excerpt: "Le gouvernement présente sa méthode aux syndicats et au patronat avant de nouveaux arbitrages.",
    chapo:
      "Le dossier des retraites revient dans l'agenda politique avec une séquence de discussions destinée à préciser les marges de compromis.",
    content: "Le gouvernement veut rouvrir le dialogue sur le financement du système et l'emploi des seniors.\n\nLes partenaires sociaux demandent des garanties sur la pénibilité, les carrières longues et le niveau des pensions.\n\nUne première réunion de méthode a été organisée avec les organisations représentatives.\n\nAucune mesure définitive n'a été annoncée à ce stade.\n\nPlusieurs cycles techniques doivent précéder les décisions politiques.\n\nLa phase actuelle reste celle de la concertation.\n\nLe niveau d'acceptabilité sociale sera déterminant pour la suite du dossier.",
    sections: {
      context: "Le gouvernement veut rouvrir le dialogue sur le financement du système et l'emploi des seniors. Les partenaires sociaux demandent des garanties sur la pénibilité, les carrières longues et le niveau des pensions.",
      facts: ["Une première réunion de méthode a été organisée avec les organisations représentatives.", "Aucune mesure définitive n'a été annoncée à ce stade.", "Plusieurs cycles techniques doivent précéder les décisions politiques."],
      takeaway: ["La phase actuelle reste celle de la concertation.", "Le niveau d'acceptabilité sociale sera déterminant pour la suite du dossier."],
    },
    category: "politique",
    status: "published",
    score: 91,
    sourceName: "Bobo News",
    sourceDisplay: "hidden",
    imageAlt: "Façade d'un bâtiment institutionnel français",
    publishedAt: "2026-07-02T09:30:00+02:00",
    readingTime: 3,
    badge: "Mis à jour",
    tags: ["Retraites", "Gouvernement", "Dialogue social"],
  },
  {
    id: "art-003",
    title: "Canicule : plusieurs régions françaises placées sous surveillance",
    slug: "canicule-regions-francaises-surveillance",
    excerpt: "Les autorités sanitaires appellent à la prudence face à un épisode de chaleur durable.",
    chapo:
      "Un épisode de fortes températures concerne une partie du territoire, avec une attention particulière portée aux publics fragiles.",
    content: "Les épisodes de chaleur se multiplient au début de l'été et mobilisent les services de santé publique.\n\nLes prévisions indiquent des températures élevées sur plusieurs jours, notamment dans le sud et le centre du pays.\n\nDes recommandations sont diffusées pour les personnes âgées, les enfants et les travailleurs exposés.\n\nLes collectivités adaptent certains horaires d'activités et dispositifs d'accueil.\n\nLes transports et la consommation électrique font partie des points surveillés.\n\nL'épisode impose une vigilance sanitaire immédiate.\n\nL'analyse climatique de long terme devra être distinguée des prévisions de court terme.",
    sections: {
      context: "Les épisodes de chaleur se multiplient au début de l'été et mobilisent les services de santé publique. Les prévisions indiquent des températures élevées sur plusieurs jours, notamment dans le sud et le centre du pays.",
      facts: ["Des recommandations sont diffusées pour les personnes âgées, les enfants et les travailleurs exposés.", "Les collectivités adaptent certains horaires d'activités et dispositifs d'accueil.", "Les transports et la consommation électrique font partie des points surveillés."],
      takeaway: ["L'épisode impose une vigilance sanitaire immédiate.", "L'analyse climatique de long terme devra être distinguée des prévisions de court terme."],
    },
    category: "france",
    status: "published",
    score: 89,
    sourceName: "Services météorologiques",
    sourceDisplay: "discreet",
    imageAlt: "Rue française sous forte chaleur",
    publishedAt: "2026-07-02T08:55:00+02:00",
    readingTime: 4,
    badge: "Flash",
    tags: ["Canicule", "Santé", "Météo"],
  },
  {
    id: "art-004",
    title: "Mercato : le PSG avance sur deux dossiers prioritaires",
    slug: "mercato-psg-dossiers-prioritaires",
    excerpt: "Le club parisien cherche à renforcer son effectif avant la reprise européenne.",
    chapo:
      "Le Paris Saint-Germain prépare une phase active du marché estival, avec deux postes identifiés comme prioritaires.",
    content: "Le club veut anticiper la reprise de la Ligue des champions et stabiliser son effectif.\n\nLes discussions restent dépendantes du prix des joueurs ciblés et de possibles départs.\n\nDeux secteurs de jeu sont considérés comme prioritaires par le staff sportif.\n\nAucune signature majeure n'a encore été officialisée.\n\nLa concurrence européenne reste forte sur les profils jeunes déjà expérimentés.\n\nLe PSG veut avancer vite, mais le marché reste contraint.\n\nLes annonces officielles permettront de mesurer l'ampleur réelle du recrutement.",
    sections: {
      context: "Le club veut anticiper la reprise de la Ligue des champions et stabiliser son effectif. Les discussions restent dépendantes du prix des joueurs ciblés et de possibles départs.",
      facts: ["Deux secteurs de jeu sont considérés comme prioritaires par le staff sportif.", "Aucune signature majeure n'a encore été officialisée.", "La concurrence européenne reste forte sur les profils jeunes déjà expérimentés."],
      takeaway: ["Le PSG veut avancer vite, mais le marché reste contraint.", "Les annonces officielles permettront de mesurer l'ampleur réelle du recrutement."],
    },
    category: "sport",
    status: "published",
    score: 82,
    sourceName: "Presse sportive",
    sourceDisplay: "discreet",
    imageAlt: "Stade de football éclairé",
    publishedAt: "2026-07-02T08:20:00+02:00",
    readingTime: 3,
    tags: ["Football", "Mercato", "PSG"],
  },
  {
    id: "art-005",
    title: "Intelligence artificielle : une méthode progresse sur les textes longs",
    slug: "ia-methode-textes-longs",
    excerpt: "Des chercheurs présentent une approche destinée à réduire les erreurs de contexte dans l'analyse documentaire.",
    chapo:
      "Une équipe de recherche décrit une méthode visant à améliorer la compréhension de documents complexes par les systèmes d'IA.",
    content: "Les modèles de langage sont de plus en plus utilisés pour résumer, rechercher et comparer des documents volumineux.\n\nLa fiabilité reste un enjeu central lorsque les textes contiennent des hypothèses, des citations et des données contradictoires.\n\nLa méthode vise à mieux relier les réponses aux passages pertinents du document.\n\nLes premiers résultats concernent l'analyse de textes longs et structurés.\n\nDes évaluations indépendantes restent nécessaires avant tout usage sensible.\n\nL'avancée est prometteuse pour la recherche documentaire.\n\nElle ne supprime pas la nécessité d'une vérification humaine sur les sujets à fort enjeu.",
    sections: {
      context: "Les modèles de langage sont de plus en plus utilisés pour résumer, rechercher et comparer des documents volumineux. La fiabilité reste un enjeu central lorsque les textes contiennent des hypothèses, des citations et des données contradictoires.",
      facts: ["La méthode vise à mieux relier les réponses aux passages pertinents du document.", "Les premiers résultats concernent l'analyse de textes longs et structurés.", "Des évaluations indépendantes restent nécessaires avant tout usage sensible."],
      takeaway: ["L'avancée est prometteuse pour la recherche documentaire.", "Elle ne supprime pas la nécessité d'une vérification humaine sur les sujets à fort enjeu."],
    },
    category: "technologie",
    status: "published",
    score: 84,
    sourceName: "Publication scientifique",
    sourceDisplay: "discreet",
    imageAlt: "Serveurs et écrans de données",
    publishedAt: "2026-07-02T07:45:00+02:00",
    readingTime: 4,
    badge: "Analyse",
    tags: ["IA", "Recherche", "Données"],
  },
  {
    id: "art-006",
    title: "Budget 2026 : les premiers arbitrages se précisent à Bercy",
    slug: "budget-2026-arbitrages-bercy",
    excerpt: "Le gouvernement cherche un équilibre entre maîtrise du déficit et financement des priorités publiques.",
    chapo:
      "La préparation du budget 2026 entre dans une phase décisive, avec des marges de manoeuvre limitées pour l'exécutif.",
    content: "Les finances publiques restent sous surveillance alors que plusieurs ministères défendent leurs crédits.\n\nLe débat budgétaire devrait structurer la rentrée politique et les discussions parlementaires.\n\nLes ministères doivent transmettre leurs demandes et scénarios d'économies.\n\nLes priorités affichées concernent notamment la sécurité, l'éducation et la transition écologique.\n\nLes oppositions demandent davantage de transparence sur les pistes retenues.\n\nLe budget devient l'un des dossiers politiques centraux des prochains mois.\n\nLes arbitrages seront observés à la fois sur le plan économique et social.",
    sections: {
      context: "Les finances publiques restent sous surveillance alors que plusieurs ministères défendent leurs crédits. Le débat budgétaire devrait structurer la rentrée politique et les discussions parlementaires.",
      facts: ["Les ministères doivent transmettre leurs demandes et scénarios d'économies.", "Les priorités affichées concernent notamment la sécurité, l'éducation et la transition écologique.", "Les oppositions demandent davantage de transparence sur les pistes retenues."],
      takeaway: ["Le budget devient l'un des dossiers politiques centraux des prochains mois.", "Les arbitrages seront observés à la fois sur le plan économique et social."],
    },
    category: "politique",
    status: "published",
    score: 86,
    sourceName: "Bobo News",
    sourceDisplay: "hidden",
    imageAlt: "Documents budgétaires et assemblée",
    publishedAt: "2026-07-02T07:05:00+02:00",
    readingTime: 4,
    badge: "Mis à jour",
    tags: ["Budget", "Bercy", "Politique"],
  },
  {
    id: "art-007",
    title: "Une exoplanète rocheuse relance les recherches sur l'habitabilité",
    slug: "exoplanete-rocheuse-recherches-habitabilite",
    excerpt: "La planète se situe dans une zone compatible avec la présence possible d'eau liquide.",
    chapo:
      "Des astronomes signalent une nouvelle cible d'observation parmi les exoplanètes situées dans une zone dite habitable.",
    content: "Les exoplanètes rocheuses proches de la zone habitable intéressent les chercheurs car elles peuvent offrir des conditions physiques comparables à certains environnements connus.\n\nLa présence d'eau liquide n'est toutefois pas établie par cette seule localisation.\n\nLa planète identifiée orbite autour d'une étoile à une distance compatible avec une température modérée.\n\nSon atmosphère n'a pas encore été caractérisée.\n\nDe nouvelles observations seront nécessaires pour préciser sa composition.\n\nLa découverte constitue une cible scientifique intéressante.\n\nElle ne permet pas de conclure à une forme de vie ou à une habitabilité confirmée.",
    sections: {
      context: "Les exoplanètes rocheuses proches de la zone habitable intéressent les chercheurs car elles peuvent offrir des conditions physiques comparables à certains environnements connus. La présence d'eau liquide n'est toutefois pas établie par cette seule localisation.",
      facts: ["La planète identifiée orbite autour d'une étoile à une distance compatible avec une température modérée.", "Son atmosphère n'a pas encore été caractérisée.", "De nouvelles observations seront nécessaires pour préciser sa composition."],
      takeaway: ["La découverte constitue une cible scientifique intéressante.", "Elle ne permet pas de conclure à une forme de vie ou à une habitabilité confirmée."],
    },
    category: "science",
    status: "published",
    score: 81,
    sourceName: "Observatoire européen",
    sourceDisplay: "discreet",
    imageAlt: "Vue d'artiste d'une planète lointaine",
    publishedAt: "2026-07-02T06:15:00+02:00",
    readingTime: 3,
    tags: ["Espace", "Recherche", "Exoplanète"],
  },
  {
    id: "art-008",
    title: "Festival d'Avignon : les lignes fortes de l'édition 2026",
    slug: "festival-avignon-edition-2026",
    excerpt: "La programmation mêle créations contemporaines, grands textes et nouvelles compagnies.",
    chapo:
      "Le Festival d'Avignon présente une édition tournée vers la création, avec une place importante accordée aux jeunes équipes artistiques.",
    content: "Le festival reste l'un des rendez-vous majeurs du théâtre en France et en Europe.\n\nLa programmation cherche à maintenir un équilibre entre noms confirmés et découvertes.\n\nPlusieurs créations traiteront de transmission, de migrations et de rapport aux institutions.\n\nDes compagnies émergentes seront associées à des lieux emblématiques du festival.\n\nDes rencontres publiques sont prévues autour de certains spectacles.\n\nL'édition 2026 confirme une volonté d'ouverture.\n\nLe programme mise sur une alternance entre exigence artistique et accessibilité.",
    sections: {
      context: "Le festival reste l'un des rendez-vous majeurs du théâtre en France et en Europe. La programmation cherche à maintenir un équilibre entre noms confirmés et découvertes.",
      facts: ["Plusieurs créations traiteront de transmission, de migrations et de rapport aux institutions.", "Des compagnies émergentes seront associées à des lieux emblématiques du festival.", "Des rencontres publiques sont prévues autour de certains spectacles."],
      takeaway: ["L'édition 2026 confirme une volonté d'ouverture.", "Le programme mise sur une alternance entre exigence artistique et accessibilité."],
    },
    category: "culture",
    status: "published",
    score: 80,
    sourceName: "Organisation du festival",
    sourceDisplay: "discreet",
    imageAlt: "Cour de théâtre pendant un festival",
    publishedAt: "2026-07-02T05:10:00+02:00",
    readingTime: 3,
    tags: ["Théâtre", "Festival", "Culture"],
  },
  {
    id: "art-009",
    title: "Ukraine : Kyiv de nouveau touchée par des frappes nocturnes",
    slug: "ukraine-frappes-kyiv-secours",
    excerpt: "Les secours font état d'un bilan humain lourd, susceptible d'évoluer dans les prochaines heures.",
    chapo:
      "La capitale ukrainienne a été visée pendant la nuit par une série de frappes, selon les autorités locales.",
    content: "Les frappes contre les villes ukrainiennes se poursuivent alors que le front reste instable.\n\nLes bilans communiqués dans les premières heures peuvent évoluer avec les opérations de secours.\n\nLes autorités locales rapportent plusieurs immeubles endommagés.\n\nLes services de secours poursuivent les recherches.\n\nLe bilan exact devra être confirmé par des sources indépendantes.\n\nL'événement illustre la persistance des attaques contre les zones urbaines.\n\nCertaines informations restent à confirmer en raison de la situation sur place.",
    sections: {
      context: "Les frappes contre les villes ukrainiennes se poursuivent alors que le front reste instable. Les bilans communiqués dans les premières heures peuvent évoluer avec les opérations de secours.",
      facts: ["Les autorités locales rapportent plusieurs immeubles endommagés.", "Les services de secours poursuivent les recherches.", "Le bilan exact devra être confirmé par des sources indépendantes."],
      takeaway: ["L'événement illustre la persistance des attaques contre les zones urbaines.", "Certaines informations restent à confirmer en raison de la situation sur place."],
    },
    category: "international",
    status: "published",
    score: 92,
    sourceName: "Services de secours ukrainiens",
    sourceDisplay: "discreet",
    imageAlt: "Ville endommagée après des frappes",
    publishedAt: "2026-07-02T09:00:00+02:00",
    readingTime: 4,
    badge: "En direct",
    tags: ["Ukraine", "Kyiv", "Guerre"],
  },
  {
    id: "art-010",
    title: "Tour de France : Pogacar s'impose sur la cinquième étape",
    slug: "tour-france-pogacar-cinquieme-etape",
    excerpt: "Le coureur slovène remporte l'étape après une accélération décisive dans le final.",
    chapo:
      "La cinquième étape du Tour a offert un premier signal sportif fort, sans bouleverser totalement le classement général.",
    content: "Les premières étapes servent souvent à observer l'état de forme des favoris avant les difficultés majeures.\n\nPogacar était attendu parmi les coureurs capables de prendre rapidement l'initiative.\n\nLe Slovène a attaqué dans les derniers kilomètres.\n\nSes principaux concurrents ont limité les écarts.\n\nLe classement général reste encore serré.\n\nCette victoire confirme la forme de Pogacar.\n\nLa course reste ouverte avant l'arrivée des étapes les plus sélectives.",
    sections: {
      context: "Les premières étapes servent souvent à observer l'état de forme des favoris avant les difficultés majeures. Pogacar était attendu parmi les coureurs capables de prendre rapidement l'initiative.",
      facts: ["Le Slovène a attaqué dans les derniers kilomètres.", "Ses principaux concurrents ont limité les écarts.", "Le classement général reste encore serré."],
      takeaway: ["Cette victoire confirme la forme de Pogacar.", "La course reste ouverte avant l'arrivée des étapes les plus sélectives."],
    },
    category: "sport",
    status: "published",
    score: 83,
    sourceName: "Direction de course",
    sourceDisplay: "discreet",
    imageAlt: "Peloton cycliste sur route",
    publishedAt: "2026-07-02T06:40:00+02:00",
    readingTime: 3,
    badge: "Nouveau",
    tags: ["Cyclisme", "Tour de France", "Pogacar"],
  },
  {
    id: "art-011",
    title: "Apple présente un casque de réalité mixte plus léger",
    slug: "apple-casque-realite-mixte",
    excerpt: "Le constructeur mise sur un format allégé et de nouveaux usages professionnels.",
    chapo:
      "Apple dévoile une nouvelle génération de casque de réalité mixte, avec l'objectif de rendre l'appareil plus pratique au quotidien.",
    content: "Le marché de la réalité mixte reste encore limité par le prix, l'autonomie et le manque d'usages grand public évidents.\n\nLes fabricants cherchent à convaincre les entreprises autant que les particuliers.\n\nLe nouveau modèle est présenté comme plus léger.\n\nL'autonomie et le confort d'utilisation font partie des améliorations mises en avant.\n\nLes usages professionnels occupent une place importante dans la présentation.\n\nLe produit progresse techniquement.\n\nSon adoption dépendra de la capacité d'Apple à installer des usages réguliers.",
    sections: {
      context: "Le marché de la réalité mixte reste encore limité par le prix, l'autonomie et le manque d'usages grand public évidents. Les fabricants cherchent à convaincre les entreprises autant que les particuliers.",
      facts: ["Le nouveau modèle est présenté comme plus léger.", "L'autonomie et le confort d'utilisation font partie des améliorations mises en avant.", "Les usages professionnels occupent une place importante dans la présentation."],
      takeaway: ["Le produit progresse techniquement.", "Son adoption dépendra de la capacité d'Apple à installer des usages réguliers."],
    },
    category: "technologie",
    status: "published",
    score: 81,
    sourceName: "Annonce constructeur",
    sourceDisplay: "discreet",
    imageAlt: "Casque de réalité mixte sur fond clair",
    publishedAt: "2026-07-02T05:30:00+02:00",
    readingTime: 3,
    tags: ["Apple", "Réalité mixte", "Tech"],
  },
  {
    id: "art-012",
    title: "Éducation : des syndicats préparent une mobilisation de rentrée",
    slug: "education-syndicats-mobilisation-rentree",
    excerpt: "Les organisations demandent des moyens supplémentaires pour les écoles avant septembre.",
    chapo:
      "Plusieurs syndicats enseignants appellent à préparer une journée de mobilisation pour peser sur les arbitrages de rentrée.",
    content: "La rentrée scolaire concentre traditionnellement les tensions sur les postes, les remplacements et les conditions de travail.\n\nLes représentants syndicaux estiment que les annonces actuelles ne répondent pas aux besoins du terrain.\n\nLes syndicats évoquent un manque de moyens dans plusieurs académies.\n\nLe ministère assure que des recrutements et ajustements sont en cours.\n\nLa mobilisation pourrait devenir un premier test social à la rentrée.\n\nLe dossier éducatif reste sensible.\n\nLes prochaines annonces budgétaires seront déterminantes pour mesurer l'ampleur du conflit.",
    sections: {
      context: "La rentrée scolaire concentre traditionnellement les tensions sur les postes, les remplacements et les conditions de travail. Les représentants syndicaux estiment que les annonces actuelles ne répondent pas aux besoins du terrain.",
      facts: ["Les syndicats évoquent un manque de moyens dans plusieurs académies.", "Le ministère assure que des recrutements et ajustements sont en cours.", "La mobilisation pourrait devenir un premier test social à la rentrée."],
      takeaway: ["Le dossier éducatif reste sensible.", "Les prochaines annonces budgétaires seront déterminantes pour mesurer l'ampleur du conflit."],
    },
    category: "france",
    status: "published",
    score: 79,
    sourceName: "Syndicats enseignants",
    sourceDisplay: "discreet",
    imageAlt: "Salle de classe vide",
    publishedAt: "2026-07-02T04:45:00+02:00",
    readingTime: 3,
    tags: ["Éducation", "Rentrée", "Société"],
  },
];

/**
 * Injecte les corps longs (>= 10 000 caractères) : `sections` alimente le rendu
 * public, `content` est reconstruit à partir des sections pour que la longueur
 * contrôlée corresponde au texte affiché, et `readingTime` est recalculé.
 */
const seededArticles: Article[] = baseArticles.map((article) => {
  const longForm = articleLongForm[article.slug];

  if (!longForm) {
    return article;
  }

  const content = [longForm.context, ...longForm.facts, longForm.perspective, ...longForm.takeaway].join("\n\n");

  return {
    ...article,
    sections: longForm,
    content,
    readingTime: calculateReadingTime(content),
  };
});

/** Jeu éditorial local de secours : 12 articles historiques + 100 articles générés. */
export const articlesMock: Article[] = [...seededArticles, ...generatedArticles];
