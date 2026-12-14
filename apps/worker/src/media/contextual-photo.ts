import { mediaThemeKey } from "./brand-layout";
/**
 * Contexte photographique d'un article, sans appel réseau.
 *
 * - Pays cités → sélection nationale (articles de sport) ou capitale.
 * - Sujet (justice, Parlement, santé, football, cinéma...) → lieux et
 *   institutions emblématiques, dont les pages Wikipédia portent des photos
 *   libres (Wikimedia Commons).
 * - Rubrique → lieux par défaut, en dernier recours.
 *
 * Ces photos sont publiées comme « photo d'illustration » (jamais présentées
 * comme une photo de l'événement) et alternées d'un article à l'autre.
 */

export function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

type Country = { names: string[]; capital: string; team: string };

/** Pays → page de la capitale et nom de la sélection (« d'Argentine »). */
const COUNTRIES: Country[] = [
  { names: ["france", "francais", "francaise", "bleus"], capital: "Paris", team: "de France" },
  { names: ["allemagne", "allemand", "allemande"], capital: "Berlin", team: "d'Allemagne" },
  { names: ["espagne", "espagnol", "espagnole"], capital: "Madrid", team: "d'Espagne" },
  { names: ["italie", "italien", "italienne"], capital: "Rome", team: "d'Italie" },
  { names: ["angleterre", "anglais", "anglaise"], capital: "Londres", team: "d'Angleterre" },
  { names: ["royaume uni", "grande bretagne", "britannique", "britanniques"], capital: "Londres", team: "d'Angleterre" },
  { names: ["ecosse", "ecossais"], capital: "Édimbourg", team: "d'Écosse" },
  { names: ["pays de galles", "gallois"], capital: "Cardiff", team: "du pays de Galles" },
  { names: ["irlande", "irlandais"], capital: "Dublin", team: "de la république d'Irlande" },
  { names: ["etats unis", "americain", "americaine", "americains", "usa"], capital: "Washington (district de Columbia)", team: "des États-Unis" },
  { names: ["canada", "canadien", "canadienne"], capital: "Ottawa", team: "du Canada" },
  { names: ["mexique", "mexicain", "mexicaine"], capital: "Mexico", team: "du Mexique" },
  { names: ["bresil", "bresilien", "bresilienne"], capital: "Rio de Janeiro", team: "du Brésil" },
  { names: ["argentine", "argentin", "argentins"], capital: "Buenos Aires", team: "d'Argentine" },
  { names: ["uruguay", "uruguayen"], capital: "Montevideo", team: "d'Uruguay" },
  { names: ["paraguay", "paraguayen", "paraguayenne"], capital: "Asuncion", team: "du Paraguay" },
  { names: ["colombie", "colombien"], capital: "Bogota", team: "de Colombie" },
  { names: ["chili", "chilien"], capital: "Santiago (Chili)", team: "du Chili" },
  { names: ["perou", "peruvien"], capital: "Lima", team: "du Pérou" },
  { names: ["venezuela", "venezuelien"], capital: "Caracas", team: "du Venezuela" },
  { names: ["equateur"], capital: "Quito", team: "d'Équateur" },
  { names: ["cuba", "cubain"], capital: "La Havane", team: "de Cuba" },
  { names: ["haiti", "haitien"], capital: "Port-au-Prince", team: "d'Haïti" },
  { names: ["portugal", "portugais"], capital: "Lisbonne", team: "du Portugal" },
  { names: ["belgique", "belge", "belges"], capital: "Bruxelles", team: "de Belgique" },
  { names: ["pays bas", "neerlandais", "hollande"], capital: "Amsterdam", team: "des Pays-Bas" },
  { names: ["suisse"], capital: "Berne", team: "de Suisse" },
  { names: ["autriche", "autrichien"], capital: "Vienne (Autriche)", team: "d'Autriche" },
  { names: ["croatie", "croate"], capital: "Zagreb", team: "de Croatie" },
  { names: ["serbie", "serbe"], capital: "Belgrade", team: "de Serbie" },
  { names: ["pologne", "polonais"], capital: "Varsovie", team: "de Pologne" },
  { names: ["hongrie", "hongrois"], capital: "Budapest", team: "de Hongrie" },
  { names: ["grece", "grec", "grecque"], capital: "Athènes", team: "de Grèce" },
  { names: ["turquie", "turc", "turque"], capital: "Istanbul", team: "de Turquie" },
  { names: ["suede", "suedois"], capital: "Stockholm", team: "de Suède" },
  { names: ["norvege", "norvegien"], capital: "Oslo", team: "de Norvège" },
  { names: ["danemark", "danois"], capital: "Copenhague", team: "du Danemark" },
  { names: ["finlande", "finlandais"], capital: "Helsinki", team: "de Finlande" },
  { names: ["russie", "russe", "russes", "kremlin"], capital: "Moscou", team: "de Russie" },
  { names: ["ukraine", "ukrainien", "ukrainienne", "kiev"], capital: "Kiev", team: "d'Ukraine" },
  { names: ["chine", "chinois", "chinoise", "pekin"], capital: "Pékin", team: "de Chine" },
  { names: ["japon", "japonais", "japonaise"], capital: "Tokyo", team: "du Japon" },
  { names: ["coree du sud", "sud coreen"], capital: "Séoul", team: "de Corée du Sud" },
  { names: ["coree du nord", "nord coreen"], capital: "Pyongyang", team: "de Corée du Nord" },
  { names: ["taiwan", "taiwanais"], capital: "Taipei", team: "de Taïwan" },
  { names: ["inde", "indien", "indienne"], capital: "New Delhi", team: "d'Inde" },
  { names: ["pakistan", "pakistanais"], capital: "Islamabad", team: "du Pakistan" },
  { names: ["afghanistan", "afghan"], capital: "Kaboul", team: "d'Afghanistan" },
  { names: ["iran", "iranien", "iranienne"], capital: "Téhéran", team: "d'Iran" },
  { names: ["irak", "irakien"], capital: "Bagdad", team: "d'Irak" },
  { names: ["syrie", "syrien", "syrienne"], capital: "Damas", team: "de Syrie" },
  { names: ["liban", "libanais"], capital: "Beyrouth", team: "du Liban" },
  { names: ["israel", "israelien", "israelienne"], capital: "Jérusalem", team: "d'Israël" },
  { names: ["gaza", "palestine", "palestinien", "palestiniens", "cisjordanie"], capital: "Gaza (ville)", team: "de Palestine" },
  { names: ["arabie saoudite", "saoudien"], capital: "Riyad", team: "d'Arabie saoudite" },
  { names: ["qatar", "qatari"], capital: "Doha", team: "du Qatar" },
  { names: ["emirats arabes unis", "dubai"], capital: "Dubaï", team: "des Émirats arabes unis" },
  { names: ["egypte", "egyptien", "egyptienne"], capital: "Le Caire", team: "d'Égypte" },
  { names: ["maroc", "marocain", "marocaine", "lions de l atlas"], capital: "Rabat", team: "du Maroc" },
  { names: ["algerie", "algerien", "algerienne"], capital: "Alger", team: "d'Algérie" },
  { names: ["tunisie", "tunisien", "tunisienne"], capital: "Tunis", team: "de Tunisie" },
  { names: ["senegal", "senegalais"], capital: "Dakar", team: "du Sénégal" },
  { names: ["cote d ivoire", "ivoirien", "ivoirienne"], capital: "Abidjan", team: "de Côte d'Ivoire" },
  { names: ["cameroun", "camerounais"], capital: "Yaoundé", team: "du Cameroun" },
  { names: ["nigeria", "nigerian"], capital: "Lagos", team: "du Nigeria" },
  { names: ["ghana", "ghaneen"], capital: "Accra", team: "du Ghana" },
  { names: ["mali", "malien"], capital: "Bamako", team: "du Mali" },
  { names: ["burkina faso", "burkinabe"], capital: "Ouagadougou", team: "du Burkina Faso" },
  { names: ["niger", "nigerien"], capital: "Niamey", team: "du Niger" },
  { names: ["cap vert", "capverdien"], capital: "Praia", team: "du Cap-Vert" },
  { names: ["rd congo", "republique democratique du congo", "congolais", "kinshasa"], capital: "Kinshasa", team: "de république démocratique du Congo" },
  { names: ["afrique du sud", "sud africain"], capital: "Le Cap", team: "d'Afrique du Sud" },
  { names: ["kenya", "kenyan"], capital: "Nairobi", team: "du Kenya" },
  { names: ["ethiopie", "ethiopien"], capital: "Addis-Abeba", team: "d'Éthiopie" },
  { names: ["australie", "australien", "australienne"], capital: "Sydney", team: "d'Australie" },
  { names: ["nouvelle zelande", "neo zelandais", "all blacks"], capital: "Wellington", team: "de Nouvelle-Zélande" },
  { names: ["groenland", "groenlandais"], capital: "Nuuk", team: "du Groenland" },
  { names: ["nouvelle caledonie", "caledonien"], capital: "Nouméa", team: "de Nouvelle-Calédonie" },
];

/** Sujets → pages de lieux ou d'institutions (photos de bâtiments, de sites). */
const TOPICS: Array<{ keys: string[]; pages: string[] }> = [
  { keys: ["assemblee nationale", "depute", "deputes", "motion de censure", "legislatives", "hemicycle"], pages: ["Palais Bourbon"] },
  { keys: ["senat", "senateur", "senateurs", "senatoriales"], pages: ["Palais du Luxembourg"] },
  { keys: ["elysee", "president de la republique", "chef de l etat"], pages: ["Palais de l'Élysée"] },
  { keys: ["premier ministre", "matignon", "gouvernement"], pages: ["Hôtel de Matignon"] },
  { keys: ["tribunal", "proces", "justice", "juge", "juges", "condamne", "condamnation", "cour d appel", "avocat", "magistrat", "parquet", "mis en examen"], pages: ["Palais de justice de Paris", "Cour de cassation (France)"] },
  { keys: ["prison", "detenu", "detenus", "incarcere", "penitentiaire"], pages: ["Prison de la Santé"] },
  { keys: ["police", "policier", "policiers", "gendarme", "gendarmerie", "commissariat"], pages: ["Préfecture de police de Paris"] },
  { keys: ["pompiers", "pompier", "sapeur pompier", "sapeurs pompiers", "incendie", "incendies", "feu de foret"], pages: ["Brigade de sapeurs-pompiers de Paris"] },
  { keys: ["armee", "militaire", "militaires", "defense nationale", "soldats", "helicoptere", "helicopteres"], pages: ["Hôtel des Invalides"] },
  { keys: ["hopital", "hopitaux", "sante", "medecin", "medecins", "urgences", "patients", "soignants", "epidemie"], pages: ["Hôpital de la Pitié-Salpêtrière", "Hôtel-Dieu de Paris"] },
  { keys: ["ecole", "eleves", "enseignant", "enseignants", "education", "baccalaureat", "bac", "college", "lycee", "universite", "etudiants"], pages: ["Sorbonne"] },
  { keys: ["bourse", "cac 40", "marches financiers", "banque", "banques", "inflation", "economie", "croissance", "entreprises", "pib"], pages: ["Palais Brongniart", "La Défense"] },
  { keys: ["union europeenne", "commission europeenne", "bruxelles", "parlement europeen", "europeens"], pages: ["Bâtiment Berlaymont", "Parlement européen"] },
  { keys: ["onu", "nations unies", "conseil de securite"], pages: ["Siège des Nations unies", "Palais des Nations"] },
  { keys: ["espace", "spatial", "fusee", "satellite", "nasa", "ariane", "astronaute"], pages: ["Centre spatial guyanais", "Kennedy Space Center"] },
  { keys: ["nucleaire", "centrale nucleaire", "edf", "electricite", "energie"], pages: ["Centrale nucléaire de Flamanville"] },
  { keys: ["train", "sncf", "rail", "ferroviaire", "tgv", "cheminots"], pages: ["Gare de Paris-Gare-de-Lyon"] },
  { keys: ["avion", "aerien", "aeroport", "compagnie aerienne", "aviation"], pages: ["Aéroport de Paris-Charles-de-Gaulle"] },
  { keys: ["agriculteurs", "agriculture", "agricole", "eleveurs"], pages: ["Salon international de l'agriculture"] },
  { keys: ["intelligence artificielle", "ia", "startup", "start up", "numerique", "tech"], pages: ["Station F", "Silicon Valley"] },
  { keys: ["smartphone", "smartphones", "telephone", "iphone"], pages: ["Apple Park"] },
  { keys: ["football", "foot", "ligue 1", "mondial", "coupe du monde", "ligue des champions", "ligue europa"], pages: ["Stade de France", "Parc des Princes", "Stade Vélodrome"] },
  { keys: ["rugby", "top 14", "xv de france"], pages: ["Stade de France", "Stade Pierre-Mauroy"] },
  { keys: ["tennis", "roland garros", "wimbledon"], pages: ["Stade Roland-Garros"] },
  { keys: ["tour de france", "cyclisme", "cycliste", "peloton", "maillot jaune"], pages: ["Col du Tourmalet", "Mont Ventoux", "Alpe d'Huez"] },
  { keys: ["formule 1", "f1", "grand prix"], pages: ["Circuit de Monaco"] },
  { keys: ["cinema", "film", "films", "festival de cannes", "realisateur"], pages: ["Palais des Festivals et des Congrès de Cannes", "Grand Rex"] },
  { keys: ["musee", "exposition", "peinture", "musees"], pages: ["Musée du Louvre", "Musée d'Orsay", "Centre Pompidou"] },
  { keys: ["concert", "musique", "chanteur", "chanteuse", "album", "festival"], pages: ["Olympia (Paris)", "Philharmonie de Paris"] },
  { keys: ["theatre", "comedien", "comedienne", "mise en scene"], pages: ["Comédie-Française"] },
  { keys: ["livre", "livres", "roman", "ecrivain", "litterature", "bibliotheque"], pages: ["Bibliothèque nationale de France"] },
  { keys: ["climat", "canicule", "rechauffement", "secheresse", "glacier", "glaciers"], pages: ["Mer de Glace"] },
  { keys: ["plage", "plages", "littoral", "baignade"], pages: ["Côte d'Azur"] },
];

/** Lieux par défaut d'une rubrique (photo d'illustration). */
const CATEGORY_DEFAULTS: Record<string, string[]> = {
  france: ["Paris", "Hôtel de ville de Paris", "Place de la Concorde"],
  politique: ["Palais Bourbon", "Palais du Luxembourg", "Hôtel de Matignon", "Palais de l'Élysée"],
  international: ["Siège des Nations unies", "Palais des Nations"],
  sport: ["Stade de France", "Parc des Princes", "Stade Vélodrome"],
  tech: ["Station F", "Silicon Valley"],
  science: ["Institut Pasteur", "Muséum national d'histoire naturelle", "Observatoire de Paris"],
  culture: ["Musée du Louvre", "Opéra Garnier", "Centre Pompidou"],
  actualite: ["Paris", "Hôtel de ville de Paris"],
};

function contains(haystack: string, needle: string) {
  return ` ${haystack} `.includes(` ${needle} `);
}

export function articleText(article: { title: string; excerpt?: string | null; tags?: string | null }) {
  return normalizeText(`${article.title} ${article.excerpt ?? ""} ${(article.tags ?? "").replace(/,/g, " ")}`);
}

/** Pays cités, dans l'ordre d'apparition dans le titre puis le chapô. */
export function countriesIn(article: { title: string; excerpt?: string | null; tags?: string | null }): Country[] {
  const text = articleText(article);
  const found: Array<{ country: Country; at: number }> = [];
  for (const country of COUNTRIES) {
    const positions = country.names.map((name) => ` ${text} `.indexOf(` ${name} `)).filter((at) => at >= 0);
    if (positions.length) found.push({ country, at: Math.min(...positions) });
  }
  return found.sort((a, b) => a.at - b.at).map((item) => item.country);
}

export function isFootballArticle(article: { title: string; excerpt?: string | null; tags?: string | null; category?: string | null }) {
  const text = articleText(article);
  return ["football", "foot", "mondial", "coupe du monde", "ligue des champions", "euro 2028", "can 2027", "selectionneur", "bleus", "lions de l atlas"].some((key) => contains(text, key));
}

export function isRugbyArticle(article: { title: string; excerpt?: string | null; tags?: string | null }) {
  const text = articleText(article);
  return ["rugby", "xv de france", "six nations", "all blacks"].some((key) => contains(text, key));
}

/** Pages des sélections nationales citées (articles de sport). */
export function nationalTeamPages(article: { title: string; excerpt?: string | null; tags?: string | null; category?: string | null }): Array<{ page: string; label: string }> {
  const rugby = isRugbyArticle(article);
  if (!rugby && !isFootballArticle(article)) return [];
  return countriesIn(article).slice(0, 2).map((country) => ({
    page: `Équipe ${country.team} de ${rugby ? "rugby à XV" : "football"}`,
    label: `Sélection ${country.team} de ${rugby ? "rugby" : "football"}`,
  }));
}

export function categorySlugOf(category: string | null | undefined): string {
  const key = mediaThemeKey(category);
  return CATEGORY_DEFAULTS[key] ? key : "actualite";
}

/**
 * Pages de contexte, de la plus proche du sujet à la plus générale : sujet
 * (lieux, institutions), capitale des pays cités, puis défauts de la rubrique.
 */
export function contextualPages(article: { title: string; excerpt?: string | null; tags?: string | null; category?: string | null }): string[] {
  const text = articleText(article);
  const pages: string[] = [];
  const add = (page: string) => { if (!pages.includes(page)) pages.push(page); };
  const title = normalizeText(article.title);
  // Sujet cité dans le titre, puis capitale des pays cités, puis sujet cité
  // dans le chapô ou les mots-clés.
  for (const topic of TOPICS) if (topic.keys.some((key) => contains(title, key))) topic.pages.forEach(add);
  for (const country of countriesIn(article).slice(0, 2)) if (country.capital !== "Paris" || categorySlugOf(article.category) === "france") add(country.capital);
  for (const topic of TOPICS) if (topic.keys.some((key) => contains(text, key))) topic.pages.forEach(add);
  (CATEGORY_DEFAULTS[categorySlugOf(article.category)] ?? CATEGORY_DEFAULTS.actualite).forEach(add);
  return pages;
}

/** Fichiers qui ne sont pas des photos de lieu (cartes, logos, drapeaux, portraits, tableaux). */
export function isContextualPhotoFile(fileName: string): boolean {
  if (!/\.(jpe?g|webp)$/i.test(fileName)) return false;
  return !/(carte|\bmap\b|_map|map_|plan_|\bplan\b|locator|localisation|location|flag|drapeau|logo|blason|armoiries|coat[_ ]of[_ ]arms|seal|sceau|signature|diagram|schema|sch[ée]ma|icon|ic[ôo]ne|portrait|painting|peinture|tableau|gravure|engraving|stamp|timbre|poster|affiche|banknote|billet|coin|pi[èe]ce|graph|chart|courbe|census|population|1[0-8][0-9]{2}|_19[0-4][0-9])/i.test(fileName);
}

/** Choix stable mais alterné d'un fichier parmi plusieurs (selon l'article). */
export function rotationIndex(seed: string, length: number): number {
  let hash = 2166136261;
  for (const char of seed) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 16777619); }
  return length ? Math.abs(hash) % length : 0;
}
