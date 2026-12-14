import type { Article, CategorySlug } from "@/lib/types";
import { calculateReadingTime } from "@/lib/article-utils";

type GeneratedTopic = {
  category: CategorySlug;
  title: string;
  focus: string;
  tags: string[];
};

const topics = [
  ["france", "Mobilités du quotidien : les petites villes réorganisent leurs centres", "la place de la voiture, des commerces et des transports partagés", ["Mobilités", "Territoires"]],
  ["france", "Logement : les maires cherchent des solutions pour les classes moyennes", "la production de logements accessibles et la rénovation du parc existant", ["Logement", "Villes"]],
  ["france", "Eau : les collectivités accélèrent la rénovation des réseaux", "les fuites, la sobriété et les investissements nécessaires", ["Eau", "Collectivités"]],
  ["france", "Hôpital : les établissements testent de nouvelles organisations estivales", "la continuité des soins et la répartition des personnels", ["Santé", "Hôpital"]],
  ["france", "Écoles rurales : un réseau de coopération se dessine entre communes", "les regroupements pédagogiques et l'accès aux services publics", ["Éducation", "Ruralité"]],
  ["france", "Industrie : les sous-traitants investissent dans la sobriété énergétique", "la modernisation des ateliers et la maîtrise des coûts", ["Industrie", "Énergie"]],
  ["france", "Littoral : les communes préparent une saison sous surveillance", "l'érosion, la fréquentation et la protection des habitants", ["Littoral", "Climat"]],
  ["france", "Justice de proximité : les tribunaux réévaluent leurs délais", "les moyens, la dématérialisation et l'accueil des justiciables", ["Justice", "Services publics"]],
  ["france", "Agriculture : les coopératives accompagnent le renouvellement des générations", "la transmission des exploitations et la diversification des revenus", ["Agriculture", "Territoires"]],
  ["france", "Transports régionaux : la fiabilité devient le nouvel indicateur", "les retards, la maintenance et l'information des voyageurs", ["Transports", "Régions"]],
  ["france", "Bibliothèques : les communes en font des lieux de services", "l'accès au numérique, à la culture et aux démarches", ["Culture", "Services publics"]],
  ["france", "Sécurité civile : les bénévoles renforcent les dispositifs locaux", "la prévention des risques et la coordination des secours", ["Sécurité", "Citoyenneté"]],
  ["france", "Énergie solaire : les projets citoyens gagnent du terrain", "le financement local et le partage de la production", ["Énergie", "Transition"]],
  ["france", "Alimentation : les cantines revoient leurs achats", "la qualité des produits, les budgets et les filières locales", ["Alimentation", "Économie"]],

  ["international", "Mer Noire : les ports adaptent leurs routes commerciales", "la sécurité maritime et la réorganisation des échanges", ["Commerce", "Géopolitique"]],
  ["international", "Sahel : les organisations régionales cherchent un nouveau dialogue", "la coopération, la sécurité et les attentes des populations", ["Afrique", "Diplomatie"]],
  ["international", "Indo-Pacifique : les îles défendent une stratégie climatique", "la montée des eaux et la place des petits États", ["Climat", "Diplomatie"]],
  ["international", "Amérique latine : les villes expérimentent des politiques de transport", "la lutte contre la congestion et les inégalités d'accès", ["Amériques", "Mobilités"]],
  ["international", "Méditerranée : les chercheurs suivent l'évolution des ressources marines", "la pêche, la température de l'eau et la coopération scientifique", ["Méditerranée", "Environnement"]],
  ["international", "Asie centrale : les infrastructures redessinent les échanges", "les corridors ferroviaires et les nouveaux équilibres régionaux", ["Asie", "Commerce"]],
  ["international", "Europe du Nord : les villes coordonnent leurs plans contre les inondations", "l'adaptation urbaine et le partage de données", ["Europe", "Climat"]],
  ["international", "Moyen-Orient : les médiateurs misent sur des accords sectoriels", "les discussions indirectes et les mesures de confiance", ["Diplomatie", "Moyen-Orient"]],
  ["international", "Océan Indien : la surveillance des pêches devient prioritaire", "la protection des ressources et la lutte contre la pêche illégale", ["Océans", "Environnement"]],
  ["international", "Le commerce mondial s'appuie davantage sur des chaînes régionales", "la résilience logistique et le coût de la relocalisation", ["Économie", "Commerce"]],
  ["international", "Les capitales européennes renforcent leurs coopérations culturelles", "la circulation des artistes et le financement des projets", ["Europe", "Culture"]],
  ["international", "Les agences humanitaires adaptent leurs réponses aux déplacements", "les besoins de long terme et la coordination sur le terrain", ["Humanitaire", "Société"]],
  ["international", "Les négociations climatiques se déplacent vers les financements", "l'aide, la transparence et le partage de l'effort", ["Climat", "Économie"]],
  ["international", "Les diasporas jouent un rôle croissant dans les économies régionales", "les transferts, les compétences et les liens entre territoires", ["Société", "Économie"]],

  ["technologie", "Les PME adoptent des assistants numériques pour leurs tâches répétitives", "les gains attendus, la formation et les limites de l'automatisation", ["IA", "PME"]],
  ["technologie", "Le logiciel libre cherche de nouveaux modèles de financement", "la maintenance, la gouvernance et la pérennité des projets", ["Logiciel", "Économie"]],
  ["technologie", "Les villes testent des capteurs pour mieux gérer l'éclairage public", "les économies d'énergie et la protection des données", ["Smart city", "Données"]],
  ["technologie", "La cybersécurité devient un sujet de direction dans les entreprises", "la prévention, les sauvegardes et la réponse aux incidents", ["Cybersécurité", "Entreprises"]],
  ["technologie", "Les outils de traduction améliorent leur prise en compte des langues rares", "les données disponibles et la nécessité d'une validation humaine", ["IA", "Langues"]],
  ["technologie", "Les batteries stationnaires accompagnent la montée des renouvelables", "le stockage, les usages et les contraintes industrielles", ["Énergie", "Innovation"]],
  ["technologie", "Le numérique responsable passe de la déclaration aux indicateurs", "la durée de vie des équipements et le coût environnemental", ["Numérique", "Environnement"]],
  ["technologie", "Les laboratoires ouvrent leurs plateformes de calcul à de nouveaux usages", "la recherche, les coûts et l'accès aux ressources", ["Recherche", "Calcul"]],
  ["technologie", "Les interfaces vocales se rapprochent des usages quotidiens", "l'accessibilité, la confidentialité et la qualité de compréhension", ["Innovation", "Accessibilité"]],
  ["technologie", "Les entreprises réorganisent leurs données autour de la qualité", "les doublons, les responsabilités et les décisions mieux documentées", ["Données", "Entreprises"]],
  ["technologie", "La robotique collaborative progresse dans les ateliers", "la sécurité, les compétences et la complémentarité avec les salariés", ["Robotique", "Industrie"]],
  ["technologie", "Les enfants apprennent à vérifier les images générées", "l'éducation aux médias et les nouveaux réflexes de preuve", ["Éducation", "IA"]],
  ["technologie", "Les satellites basse orbite transforment l'observation des territoires", "la résolution des images et les enjeux de souveraineté", ["Espace", "Données"]],
  ["technologie", "La réparation des appareils devient un marché plus structuré", "les pièces détachées, les compétences et le coût pour les ménages", ["Réparation", "Économie"]],

  ["sport", "Les clubs amateurs repensent leur formation des jeunes", "la fidélisation, l'encadrement et l'équilibre entre compétition et plaisir", ["Sport amateur", "Jeunesse"]],
  ["sport", "Préparation mentale : les méthodes se diffusent au-delà du haut niveau", "la concentration, la récupération et l'accompagnement des athlètes", ["Performance", "Santé"]],
  ["sport", "Les équipements sportifs s'adaptent aux épisodes de chaleur", "les horaires, l'accès à l'eau et la sécurité des pratiquants", ["Sport", "Climat"]],
  ["sport", "Le sport féminin consolide ses modèles économiques", "la visibilité, les audiences et la professionnalisation", ["Sport féminin", "Économie"]],
  ["sport", "Les courses urbaines cherchent un nouvel équilibre", "l'animation locale, la sécurité et les nuisances pour les riverains", ["Running", "Villes"]],
  ["sport", "Les fédérations renforcent leurs actions contre les violences", "la prévention, le signalement et la formation des encadrants", ["Éthique", "Fédérations"]],
  ["sport", "Les sports de nature mesurent leur impact sur les espaces fragiles", "la fréquentation, les itinéraires et la protection des milieux", ["Nature", "Montagne"]],
  ["sport", "L'analyse vidéo change les habitudes des équipes", "les données de performance et la place du regard de l'entraîneur", ["Données", "Football"]],
  ["sport", "Les collectivités investissent dans des terrains accessibles", "la pratique libre et la réduction des inégalités", ["Équipements", "Société"]],
  ["sport", "Le calendrier sportif devient un enjeu de récupération", "la densité des compétitions et la prévention des blessures", ["Calendrier", "Santé"]],
  ["sport", "Les arbitres cherchent à harmoniser leurs pratiques", "la formation, la technologie et la relation avec le public", ["Arbitrage", "Règles"]],
  ["sport", "Le vélo cargo s'installe dans les déplacements des clubs", "la logistique, les coûts et les bénéfices pour les associations", ["Vélo", "Mobilités"]],
  ["sport", "Les grands événements renforcent leurs engagements locaux", "l'emploi, l'héritage des équipements et la participation des habitants", ["Événements", "Territoires"]],
  ["sport", "Les jeunes athlètes apprennent à gérer leur exposition en ligne", "l'image, les réseaux sociaux et l'accompagnement des familles", ["Jeunesse", "Médias"]],

  ["politique", "Réforme territoriale : les élus demandent des compétences plus lisibles", "la répartition des responsabilités et le financement des politiques publiques", ["Institutions", "Territoires"]],
  ["politique", "Parlement : les commissions renforcent le suivi des textes votés", "l'évaluation des lois et la transparence des résultats", ["Parlement", "Démocratie"]],
  ["politique", "Finances locales : les communes arbitrent entre investissements et services", "les marges budgétaires et les choix qui affectent le quotidien", ["Budget", "Collectivités"]],
  ["politique", "Participation citoyenne : les conventions locales cherchent leur méthode", "la représentativité, le débat public et le suivi des propositions", ["Citoyenneté", "Démocratie"]],
  ["politique", "La commande publique devient un levier de transition", "les critères sociaux, environnementaux et les contraintes des acheteurs", ["Marchés publics", "Transition"]],
  ["politique", "Les partis révisent leur présence dans les territoires", "l'implantation locale et le renouvellement des équipes", ["Partis", "Territoires"]],
  ["politique", "La transparence administrative progresse par petites étapes", "l'ouverture des données et les limites liées aux informations sensibles", ["Transparence", "Administration"]],
  ["politique", "Les politiques de prévention cherchent une évaluation plus concrète", "les indicateurs, les résultats et le temps long de l'action publique", ["Prévention", "Évaluation"]],
  ["politique", "Décentralisation : les régions défendent une approche différenciée", "l'adaptation des politiques aux réalités économiques locales", ["Régions", "Décentralisation"]],
  ["politique", "La simplification des démarches revient dans l'agenda", "les formulaires, les guichets et l'accompagnement des publics fragiles", ["Administration", "Services publics"]],
  ["politique", "Les élus locaux organisent la réponse aux nouvelles mobilités", "les usages, le stationnement et la cohabitation dans l'espace public", ["Mobilités", "Villes"]],
  ["politique", "Le débat sur l'école porte aussi sur l'égalité territoriale", "les moyens, la carte scolaire et les écarts entre établissements", ["Éducation", "Égalité"]],
  ["politique", "La diplomatie économique cherche des relais dans les régions", "les exportations, les filières et l'accompagnement des entreprises", ["Économie", "Diplomatie"]],
  ["politique", "Les associations demandent une relation plus stable avec l'État", "les conventions, les financements et la continuité des missions", ["Associations", "Société"]],

  ["science", "Les forêts urbaines deviennent des observatoires du climat", "la température, la biodiversité et les méthodes de suivi", ["Climat", "Biodiversité"]],
  ["science", "Les chercheurs précisent le rôle des sols dans le stockage du carbone", "les mesures de terrain et les incertitudes des modèles", ["Environnement", "Recherche"]],
  ["science", "L'astronomie amateur contribue à surveiller les objets proches", "les réseaux d'observation et la complémentarité avec les professionnels", ["Espace", "Astronomie"]],
  ["science", "Les océans livrent de nouveaux indices sur les courants profonds", "les instruments, les données et les conséquences pour le climat", ["Océans", "Climat"]],
  ["science", "Les mathématiques appliquées aident à prévoir les risques urbains", "les simulations, leurs usages et leurs limites", ["Mathématiques", "Villes"]],
  ["science", "Les pollinisateurs deviennent un indicateur de la santé des milieux", "les protocoles d'observation et les actions de restauration", ["Biodiversité", "Agriculture"]],
  ["science", "La recherche médicale améliore le suivi des maladies chroniques", "les données de santé, le parcours des patients et la prévention", ["Médecine", "Santé"]],
  ["science", "Les matériaux biosourcés passent de l'expérience au prototype", "les performances, les coûts et le changement d'échelle", ["Matériaux", "Innovation"]],
  ["science", "Les glaciers sont suivis par une combinaison de mesures", "les images satellites, les relevés de terrain et les projections", ["Glaciers", "Climat"]],
  ["science", "Les sciences participatives élargissent la collecte de données", "la qualité des observations et la place des citoyens", ["Recherche", "Citoyens"]],
  ["science", "Les laboratoires étudient les effets du bruit sur les écosystèmes", "les méthodes de mesure et les pistes de réduction", ["Écologie", "Recherche"]],
  ["science", "La cartographie des risques gagne en précision", "les données locales, la prévention et la compréhension par le public", ["Risques", "Géographie"]],
  ["science", "Les microbes des sols intéressent l'agriculture de demain", "les interactions biologiques et les précautions d'interprétation", ["Biologie", "Agriculture"]],
  ["science", "Les observatoires du ciel partagent davantage leurs données", "la reproductibilité, les catalogues et les découvertes collaboratives", ["Astronomie", "Données"]],

  ["culture", "Les scènes indépendantes mutualisent leurs moyens", "la production, la diffusion et l'accueil des artistes", ["Spectacle vivant", "Culture"]],
  ["culture", "Les musées repensent leurs parcours pour les familles", "la médiation, l'accessibilité et le rapport aux collections", ["Musées", "Publics"]],
  ["culture", "Les librairies de quartier inventent de nouveaux rendez-vous", "la rencontre, le conseil et la vitalité des centres-villes", ["Livres", "Commerce"]],
  ["culture", "Le patrimoine industriel change de regard", "la reconversion des lieux et la mémoire des métiers", ["Patrimoine", "Histoire"]],
  ["culture", "Les festivals mesurent mieux leur empreinte environnementale", "les transports, l'énergie et les pratiques des publics", ["Festivals", "Écologie"]],
  ["culture", "Les résidences d'artistes s'ouvrent davantage aux habitants", "la création partagée et les liens avec les territoires", ["Création", "Territoires"]],
  ["culture", "Le cinéma documentaire trouve de nouveaux espaces de diffusion", "les salles, les plateformes et la rencontre avec les spectateurs", ["Cinéma", "Médias"]],
  ["culture", "Les archives locales racontent autrement les transformations urbaines", "la conservation, la collecte et la mémoire des habitants", ["Archives", "Villes"]],
  ["culture", "Les écoles d'art travaillent sur les métiers de la transition", "les nouvelles pratiques et les débouchés pour les diplômés", ["Écoles", "Création"]],
  ["culture", "La photographie contemporaine explore les paysages ordinaires", "le regard documentaire et les récits de proximité", ["Photographie", "Territoires"]],
  ["culture", "Les salles de concert renforcent leurs liens avec les associations", "l'accès aux spectacles et la diversité des publics", ["Musique", "Inclusion"]],
  ["culture", "La restauration du patrimoine mobilise des savoir-faire rares", "la transmission des techniques et les besoins de formation", ["Patrimoine", "Métiers"]],
  ["culture", "Les auteurs indépendants organisent leur présence numérique", "la découverte des œuvres et la relation avec les lecteurs", ["Édition", "Numérique"]],
  ["culture", "Les pratiques amateurs occupent une place croissante dans les villes", "les ateliers, les équipements et la reconnaissance des collectifs", ["Pratiques amateurs", "Société"]],
  ["culture", "Les créateurs investissent les formats courts pour raconter le patrimoine", "la transmission des histoires locales et les nouveaux usages audiovisuels", ["Patrimoine", "Création"]],
  ["culture", "Les centres culturels développent des projets entre art et science", "les collaborations interdisciplinaires et la médiation auprès des publics", ["Culture scientifique", "Médiation"]],
] as const;

const normalizedTopics: GeneratedTopic[] = topics.map(([category, title, focus, tags]) => ({ category, title, focus, tags: [...tags] }));

const paragraphTemplates = [
  "Le sujet s'inscrit dans une transformation progressive des usages. Sur le terrain, les acteurs avancent par étapes, en ajustant leurs méthodes à partir des résultats observés et des contraintes locales.",
  "Les premières décisions ne règlent pas toutes les difficultés. Elles permettent toutefois de clarifier les priorités, de comparer les expériences et d'identifier les points qui demanderont un suivi régulier.",
  "Les professionnels interrogés dans ce dossier insistent sur la nécessité de regarder les chiffres avec prudence. Un indicateur peut signaler une évolution sans expliquer à lui seul ses causes ni ses effets à long terme.",
  "La question du financement reste centrale. Les investissements initiaux, les coûts de fonctionnement et la capacité à maintenir l'effort dans la durée pèsent souvent davantage que l'annonce d'un nouveau dispositif.",
  "Les habitants et les usagers sont directement concernés par ces choix. Leur participation peut améliorer les solutions, à condition que la consultation soit suivie d'un retour clair et d'engagements vérifiables.",
  "Les expériences menées ailleurs offrent des repères utiles, mais elles ne sont pas transposables mécaniquement. Les différences de densité, de ressources et d'organisation modifient fortement les résultats.",
  "La transition se joue aussi dans les métiers. Elle demande de nouvelles compétences, de la formation et une organisation capable de faire circuler les connaissances entre institutions, entreprises et associations.",
  "Les données disponibles restent parfois incomplètes. Cette limite ne rend pas l'analyse impossible, mais elle invite à distinguer ce qui est établi, ce qui est probable et ce qui devra encore être documenté.",
  "Dans les prochains mois, plusieurs signaux seront observés : la fréquentation, la qualité du service, le coût réel et la capacité des équipes à tenir le rythme. Ces éléments permettront de juger la solidité de la démarche.",
  "Au-delà de l'annonce, l'enjeu est celui de la continuité. Une politique efficace doit pouvoir survivre à un calendrier, à une alternance ou à un financement exceptionnel, en s'appuyant sur des règles et des pratiques partagées.",
];

function buildContent(topic: GeneratedTopic, index: number) {
  const paragraphs = paragraphTemplates.map((template, offset) =>
    `${template} Dans le cas de ${topic.focus}, cette étape prend une forme particulière : les décisions doivent rester lisibles et compatibles avec les réalités du terrain.`,
  );
  const conclusion = `Ce dossier ne constitue pas un bilan définitif. Il offre un point de situation sur ${topic.focus} et rappelle les questions qui resteront à suivre. La réussite dépendra de la qualité de la mise en œuvre, de la transparence des résultats et de la capacité à corriger les dispositifs lorsque les faits l'exigent. Pour les lecteurs, le repère essentiel est de distinguer les annonces, les décisions effectivement appliquées et les effets mesurables. Cette méthode permet de comprendre une actualité sans céder aux conclusions trop rapides.`;
  return [
    `Comprendre ${topic.title.toLocaleLowerCase("fr-FR")}`,
    `Le dossier du jour porte sur ${topic.focus}. Cette évolution concerne à la fois les acteurs directement impliqués, les collectivités et le public qui utilise les services ou les espaces concernés. Les changements sont rarement instantanés : ils résultent de choix successifs, de contraintes budgétaires et d'arbitrages qui se mesurent dans le temps.`,
    ...paragraphs,
    `Les prochains arbitrages seront déterminants. Ils devront préciser les responsabilités, les moyens et les critères d'évaluation. À ce stade, l'information disponible permet d'identifier une tendance, mais pas de promettre un résultat automatique.`,
    conclusion,
  ].join("\n\n");
}

export const generatedArticles: Article[] = normalizedTopics.map((topic, index) => {
  const slug = `${topic.title.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${index + 1}`;
  const content = buildContent(topic, index);
  return {
    id: `generated-${String(index + 1).padStart(3, "0")}`,
    title: topic.title,
    slug,
    excerpt: `Notre dossier sur ${topic.focus}, entre tendances de fond, décisions concrètes et questions encore ouvertes.`,
    chapo: `Les acteurs concernés avancent sur ${topic.focus}, avec des résultats qui devront être évalués dans la durée.`,
    content,
    sections: { context: content.split("\n\n")[1], facts: paragraphTemplates.slice(0, 3), perspective: paragraphsFor(topic, content), takeaway: ["Les effets devront être mesurés dans la durée.", "La transparence des résultats reste un enjeu central."] },
    category: topic.category,
    status: "published",
    score: 76 + (index % 15),
    sourceName: "Rédaction Bobo News",
    sourceDisplay: "hidden",
    imageUrl: undefined,
    imageAlt: `Illustration éditoriale : ${topic.title}`,
    imageKind: "fallback",
    publishedAt: new Date(Date.UTC(2026, 6, 31 - Math.floor(index / 4), 8 + (index % 10), 0)).toISOString(),
    readingTime: calculateReadingTime(content),
    badge: index % 4 === 0 ? "Analyse" : "Nouveau",
    tags: topic.tags,
  };
});

function paragraphsFor(topic: GeneratedTopic, content: string) {
  return `L'enjeu principal concerne ${topic.focus}. Le contenu complet de ce dossier compte ${content.length.toLocaleString("fr-FR")} caractères et distingue les faits des perspectives.`;
}
