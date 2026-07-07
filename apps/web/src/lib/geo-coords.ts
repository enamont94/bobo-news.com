/**
 * Table de correspondance ville/region/pays -> coordonnées (lat, lon).
 * Utilisée pour géocoder les données de trafic agrégées côté client.
 * Granularité : ville ou région, jamais adresse précise.
 */

export type GeoCoords = { lat: number; lon: number };

// Dictionnaire principal : clé = ville normalisée (lowercase, sans accents)
const CITY_COORDS: Record<string, GeoCoords> = {
  // France - Villes et régions courantes
  paris: { lat: 48.8566, lon: 2.3522 },
  lyon: { lat: 45.7640, lon: 4.8357 },
  marseille: { lat: 43.2965, lon: 5.3698 },
  toulouse: { lat: 43.6047, lon: 1.4442 },
  nice: { lat: 43.7102, lon: 7.2620 },
  nantes: { lat: 47.2184, lon: -1.5536 },
  strasbourg: { lat: 48.5734, lon: 7.7521 },
  montpellier: { lat: 43.6108, lon: 3.8767 },
  bordeaux: { lat: 44.8378, lon: -0.5792 },
  lille: { lat: 50.6292, lon: 3.0573 },
  rennes: { lat: 48.1173, lon: -1.6778 },
  reims: { lat: 49.2577, lon: 4.0317 },
  "le havre": { lat: 49.4944, lon: 0.1079 },
  grenoble: { lat: 45.1885, lon: 5.7245 },
  dijon: { lat: 47.3220, lon: 5.0415 },
  nimes: { lat: 43.8367, lon: 4.3601 },
  toulon: { lat: 43.1242, lon: 5.9280 },
  angers: { lat: 47.4784, lon: -0.5632 },
  "saint-etienne": { lat: 45.4397, lon: 4.3872 },
  "le mans": { lat: 48.0061, lon: 0.1996 },
  brest: { lat: 48.3904, lon: -4.4861 },
  tours: { lat: 47.3941, lon: 0.6848 },
  amiens: { lat: 49.8941, lon: 2.2958 },
  limoges: { lat: 45.8336, lon: 1.2611 },
  clermont: { lat: 45.7772, lon: 3.0870 },
  "clermont-ferrand": { lat: 45.7772, lon: 3.0870 },
  villeurbanne: { lat: 45.7676, lon: 4.8797 },
  metz: { lat: 49.1193, lon: 6.1757 },
  besancon: { lat: 47.2378, lon: 6.0241 },
  perpignan: { lat: 42.6976, lon: 2.8954 },
  orleans: { lat: 47.9029, lon: 1.9039 },
  mulhouse: { lat: 47.7508, lon: 7.3359 },
  caen: { lat: 49.1829, lon: -0.3707 },
  boulogne: { lat: 48.8352, lon: 2.2407 },
  nancy: { lat: 48.6921, lon: 6.1844 },
  argenteuil: { lat: 48.9472, lon: 2.2467 },
  montreuil: { lat: 48.8637, lon: 2.4481 },
  roubaix: { lat: 50.6942, lon: 3.1746 },
  tourcoing: { lat: 50.7239, lon: 3.1613 },
  nanterre: { lat: 48.8924, lon: 2.2071 },
  avignon: { lat: 43.9493, lon: 4.8059 },
  vitry: { lat: 48.7874, lon: 2.3928 },
  montrouge: { lat: 48.8170, lon: 2.3202 },
  bouzonville: { lat: 49.2939, lon: 6.5239 },
  créteil: { lat: 48.7905, lon: 2.4548 },
  creteil: { lat: 48.7905, lon: 2.4548 },
  versailles: { lat: 48.8014, lon: 2.1301 },
  colmar: { lat: 48.0793, lon: 7.3585 },
  pau: { lat: 43.2951, lon: -0.3708 },
  poitiers: { lat: 46.5802, lon: 0.3404 },
  "aix-en-provence": { lat: 43.5297, lon: 5.4474 },
  aix: { lat: 43.5297, lon: 5.4474 },
  lorient: { lat: 47.7482, lon: -3.3680 },
  rouen: { lat: 49.4432, lon: 1.0993 },
  "saint-nazaire": { lat: 47.2736, lon: -2.2131 },
  calais: { lat: 50.9513, lon: 1.8587 },
  dunkerque: { lat: 51.0342, lon: 2.3770 },
  aulnay: { lat: 48.9394, lon: 2.4975 },
  "la rochelle": { lat: 46.1603, lon: -1.1511 },
  antibes: { lat: 43.5804, lon: 7.1283 },
  cannes: { lat: 43.5528, lon: 7.0174 },
  "saint-denis": { lat: 48.9362, lon: 2.3574 },
  beziers: { lat: 43.3442, lon: 3.2154 },
  valence: { lat: 44.9334, lon: 4.8924 },
  cherbourg: { lat: 49.6333, lon: -1.6167 },
  // Île-de-France
  "ile-de-france": { lat: 48.8499, lon: 2.6370 },
  banlieue: { lat: 48.8499, lon: 2.6370 },
  // Régions françaises
  "occitanie": { lat: 43.6047, lon: 1.4442 },
  "bretagne": { lat: 48.2020, lon: -2.9326 },
  "normandie": { lat: 49.1829, lon: -0.3707 },
  "hauts-de-france": { lat: 50.6292, lon: 3.0573 },
  "grand-est": { lat: 48.6921, lon: 6.1844 },
  "pays-de-la-loire": { lat: 47.2184, lon: -1.5536 },
  "nouvelle-aquitaine": { lat: 44.8378, lon: -0.5792 },
  "auvergne-rhone-alpes": { lat: 45.7640, lon: 4.8357 },
  "provence-alpes-cote-dazur": { lat: 43.9493, lon: 4.8059 },
  paca: { lat: 43.9493, lon: 4.8059 },
  "centre-val-de-loire": { lat: 47.9029, lon: 1.9039 },
  bourgogne: { lat: 47.3220, lon: 5.0415 },
  alsace: { lat: 48.3165, lon: 7.4413 },
  lorraine: { lat: 49.1193, lon: 6.1757 },
  champagne: { lat: 49.2577, lon: 4.0317 },
  picardie: { lat: 49.8941, lon: 2.2958 },
  "pays de la loire": { lat: 47.2184, lon: -1.5536 },
  // DOM-TOM
  reunion: { lat: -21.1151, lon: 55.5364 },
  "la reunion": { lat: -21.1151, lon: 55.5364 },
  martinique: { lat: 14.6415, lon: -61.0242 },
  guadeloupe: { lat: 16.2650, lon: -61.5510 },
  "guyane": { lat: 3.9339, lon: -53.1258 },
  mayotte: { lat: -12.8275, lon: 45.1662 },
  // Europe
  london: { lat: 51.5074, lon: -0.1278 },
  londres: { lat: 51.5074, lon: -0.1278 },
  berlin: { lat: 52.5200, lon: 13.4050 },
  madrid: { lat: 40.4168, lon: -3.7038 },
  rome: { lat: 41.9028, lon: 12.4964 },
  bruxelles: { lat: 50.8503, lon: 4.3517 },
  brussels: { lat: 50.8503, lon: 4.3517 },
  amsterdam: { lat: 52.3676, lon: 4.9041 },
  lisbonne: { lat: 38.7223, lon: -9.1393 },
  lisbon: { lat: 38.7223, lon: -9.1393 },
  berne: { lat: 46.9480, lon: 7.4474 },
  zurich: { lat: 47.3769, lon: 8.5417 },
  geneve: { lat: 46.2044, lon: 6.1432 },
  vienne: { lat: 48.2082, lon: 16.3738 },
  vienna: { lat: 48.2082, lon: 16.3738 },
  prague: { lat: 50.0755, lon: 14.4378 },
  varsovie: { lat: 52.2297, lon: 21.0122 },
  warsaw: { lat: 52.2297, lon: 21.0122 },
  budapest: { lat: 47.4979, lon: 19.0402 },
  stockholm: { lat: 59.3293, lon: 18.0686 },
  oslo: { lat: 59.9139, lon: 10.7522 },
  copenhague: { lat: 55.6761, lon: 12.5683 },
  copenhagen: { lat: 55.6761, lon: 12.5683 },
  helsinki: { lat: 60.1699, lon: 24.9384 },
  athens: { lat: 37.9838, lon: 23.7275 },
  athenes: { lat: 37.9838, lon: 23.7275 },
  bucarest: { lat: 44.4268, lon: 26.1025 },
  bucharest: { lat: 44.4268, lon: 26.1025 },
  sofia: { lat: 42.6977, lon: 23.3219 },
  // Monde
  "new york": { lat: 40.7128, lon: -74.0060 },
  "new-york": { lat: 40.7128, lon: -74.0060 },
  "los angeles": { lat: 34.0522, lon: -118.2437 },
  chicago: { lat: 41.8781, lon: -87.6298 },
  toronto: { lat: 43.6532, lon: -79.3832 },
  montreal: { lat: 45.5017, lon: -73.5673 },
  tokyo: { lat: 35.6762, lon: 139.6503 },
  beijing: { lat: 39.9042, lon: 116.4074 },
  pekin: { lat: 39.9042, lon: 116.4074 },
  shanghai: { lat: 31.2304, lon: 121.4737 },
  mumbai: { lat: 19.0760, lon: 72.8777 },
  delhi: { lat: 28.7041, lon: 77.1025 },
  "new delhi": { lat: 28.6139, lon: 77.2090 },
  dubai: { lat: 25.2048, lon: 55.2708 },
  singapore: { lat: 1.3521, lon: 103.8198 },
  sydney: { lat: -33.8688, lon: 151.2093 },
  melbourne: { lat: -37.8136, lon: 144.9631 },
  "sao paulo": { lat: -23.5505, lon: -46.6333 },
  "rio de janeiro": { lat: -22.9068, lon: -43.1729 },
  "buenos aires": { lat: -34.6037, lon: -58.3816 },
  "mexico city": { lat: 19.4326, lon: -99.1332 },
  cairo: { lat: 30.0444, lon: 31.2357 },
  "le caire": { lat: 30.0444, lon: 31.2357 },
  lagos: { lat: 6.5244, lon: 3.3792 },
  nairobi: { lat: -1.2921, lon: 36.8219 },
  johannesburg: { lat: -26.2041, lon: 28.0473 },
  casablanca: { lat: 33.5731, lon: -7.5898 },
  tunis: { lat: 36.8190, lon: 10.1658 },
  algier: { lat: 36.7372, lon: 3.0868 },
  alger: { lat: 36.7372, lon: 3.0868 },
  dakar: { lat: 14.7167, lon: -17.4677 },
  abidjan: { lat: 5.3599, lon: -4.0083 },
  // Pays (pour le fallback par pays)
  france: { lat: 46.2276, lon: 2.2137 },
  "united kingdom": { lat: 51.5074, lon: -0.1278 },
  "united states": { lat: 37.0902, lon: -95.7129 },
  germany: { lat: 51.1657, lon: 10.4515 },
  spain: { lat: 40.4637, lon: -3.7492 },
  italy: { lat: 41.8719, lon: 12.5674 },
  belgium: { lat: 50.5039, lon: 4.4699 },
  netherlands: { lat: 52.1326, lon: 5.2913 },
  switzerland: { lat: 46.8182, lon: 8.2275 },
  portugal: { lat: 39.3999, lon: -8.2245 },
  canada: { lat: 56.1304, lon: -106.3468 },
  australia: { lat: -25.2744, lon: 133.7751 },
  japan: { lat: 36.2048, lon: 138.2529 },
  china: { lat: 35.8617, lon: 104.1954 },
  india: { lat: 20.5937, lon: 78.9629 },
  brazil: { lat: -14.2350, lon: -51.9253 },
  russia: { lat: 61.5240, lon: 105.3188 },
  morocco: { lat: 31.7917, lon: -7.0926 },
  algeria: { lat: 28.0339, lon: 1.6596 },
  senegal: { lat: 14.4974, lon: -14.4524 },
};

/**
 * Normalise un texte pour la recherche (minuscule, sans accents).
 */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/**
 * Retourne les coordonnées pour une combinaison pays/région/ville.
 * Essaie dans cet ordre : ville → région → pays → null.
 */
export function resolveCoords(opts: {
  city?: string | null;
  region?: string | null;
  country?: string | null;
}): GeoCoords | null {
  const candidates = [opts.city, opts.region, opts.country]
    .filter((v): v is string => Boolean(v));

  for (const candidate of candidates) {
    const key = normalize(candidate);
    if (CITY_COORDS[key]) {
      return CITY_COORDS[key];
    }
    // Essai partiel : si une clé du dictionnaire est incluse dans le texte
    const partialMatch = Object.entries(CITY_COORDS).find(([k]) => key.includes(k) || k.includes(key));
    if (partialMatch) {
      return partialMatch[1];
    }
  }

  return null;
}
