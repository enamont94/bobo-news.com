import { getEditorialImageTheme } from "@/lib/editorial-theme";
import type { Article, ArticleImageKind, CategorySlug } from "@/lib/types";
import type { ArticleFallbackImage } from "@/data/image-fallbacks";

export type ImageResolution = {
  imageUrl: string | null;
  imageAlt: string;
  imageCredit?: string;
  imageSource?: string;
  imageKind: ArticleImageKind;
  imageTheme: string;
  confidence: number;
  provider?: "rss" | "opengraph" | "google" | "bing" | "unsplash" | "pexels" | "wikimedia" | "local" | "fallback";
};

type LocalStockEntry = {
  path: string;
  alt: string;
  credit?: string;
};

// Série photo locale : des scènes réelles, recadrées par le composant article,
// avec une image concrète pour chaque grande famille éditoriale.
const EDITORIAL_PHOTO_BY_THEME: Record<string, LocalStockEntry> = {
  france: { path: "/media/photos/editorial/france.jpg", alt: "Scène de vie urbaine dans une ville française" },
  international: { path: "/media/photos/editorial/international.jpg", alt: "Réunion de travail autour d'une table" },
  diplomacy: { path: "/media/photos/editorial/international.jpg", alt: "Réunion diplomatique autour d'une table" },
  defense: { path: "/media/photos/editorial/international.jpg", alt: "Réunion stratégique internationale" },
  nato: { path: "/media/photos/editorial/international.jpg", alt: "Réunion internationale de haut niveau" },
  politics: { path: "/media/photos/editorial/politics.jpg", alt: "Hémicycle parlementaire contemporain" },
  "social-dialogue": { path: "/media/photos/editorial/politics.jpg", alt: "Salle de débat parlementaire" },
  "pension-reform": { path: "/media/photos/editorial/politics.jpg", alt: "Hémicycle parlementaire avant une séance" },
  budget: { path: "/media/photos/editorial/politics.jpg", alt: "Salle institutionnelle dédiée au débat public" },
  justice: { path: "/media/photos/editorial/politics.jpg", alt: "Architecture institutionnelle et espace de débat" },
  tech: { path: "/media/photos/editorial/tech.jpg", alt: "Baies de serveurs dans un centre de données" },
  ai: { path: "/media/photos/editorial/tech.jpg", alt: "Infrastructure informatique et réseau de données" },
  cybersecurity: { path: "/media/photos/editorial/tech.jpg", alt: "Réseau de serveurs sécurisé" },
  "data-center": { path: "/media/photos/editorial/tech.jpg", alt: "Centre de données en fonctionnement" },
  science: { path: "/media/photos/editorial/science.jpg", alt: "Équipement scientifique dans un laboratoire" },
  health: { path: "/media/photos/editorial/science.jpg", alt: "Équipement médical et recherche clinique" },
  space: { path: "/media/photos/editorial/science.jpg", alt: "Recherche scientifique en laboratoire" },
  climate: { path: "/media/photos/editorial/science.jpg", alt: "Recherche scientifique et environnement" },
  research: { path: "/media/photos/editorial/science.jpg", alt: "Équipement de recherche scientifique" },
  sport: { path: "/media/photos/editorial/sport.jpg", alt: "Stade et piste d'athlétisme" },
  football: { path: "/media/photos/editorial/sport.jpg", alt: "Stade sportif avant une compétition" },
  culture: { path: "/media/photos/editorial/culture.jpg", alt: "Scène de spectacle en plein air" },
  cinema: { path: "/media/photos/editorial/culture.jpg", alt: "Scène culturelle éclairée" },
  music: { path: "/media/photos/editorial/culture.jpg", alt: "Scène de concert et public" },
  education: { path: "/media/photos/editorial/france.jpg", alt: "Vie quotidienne et espace urbain français" },
  economy: { path: "/media/photos/editorial/tech.jpg", alt: "Échange professionnel autour de données" },
  weather: { path: "/media/photos/editorial/france.jpg", alt: "Rue française sous la lumière du jour" },
  heatwave: { path: "/media/photos/editorial/france.jpg", alt: "Rue urbaine française par temps lumineux" },
  generic: { path: "/media/photos/editorial/france.jpg", alt: "Scène urbaine éditoriale" },
};

const LOCAL_STOCK_BY_THEME: Record<string, LocalStockEntry[]> = {
  nato: [
    { path: "/media/photos/defense/world-flags.webp", alt: "Drapeaux de l'OTAN lors d'un sommet diplomatique" },
    { path: "/media/photos/defense/europe-security.webp", alt: "Sommet de l'alliance atlantique" },
  ],
  defense: [
    { path: "/media/photos/defense/europe-security.webp", alt: "Sommet diplomatique de la défense" },
    { path: "/media/photos/defense/global-map.webp", alt: "Carte stratégique militaire et sécurité" },
    { path: "/media/photos/defense/world-flags.webp", alt: "Drapeaux et diplomatie de la défense" },
  ],
  diplomacy: [
    { path: "/media/photos/diplomacy/diplomacy-summit.webp", alt: "Table de négociation lors d'un sommet international" },
    { path: "/media/photos/diplomacy/world-flags.webp", alt: "Salle de conférence de presse diplomatique" },
  ],
  ukraine: [
    { path: "/media/photos/defense/europe-security.webp", alt: "Réunion diplomatique sur le dossier Ukraine" },
    { path: "/media/photos/defense/world-flags.webp", alt: "Drapeaux européens et internationaux" },
  ],
  war: [
    { path: "/media/photos/defense/europe-security.webp", alt: "Sommet extraordinaire sur la sécurité" },
    { path: "/media/photos/defense/global-map.webp", alt: "Carte géopolitique du conflit" },
  ],
  "middle-east": [
    { path: "/media/photos/diplomacy/world-flags.webp", alt: "Drapeaux de pays concernés lors d'une session de l'ONU" },
    { path: "/media/photos/diplomacy/diplomacy-summit.webp", alt: "Sommet diplomatique pour la paix au Moyen-Orient" },
  ],
  international: [
    { path: "/media/photos/diplomacy/world-flags.webp", alt: "Conférence internationale de presse" },
    { path: "/media/photos/defense/global-map.webp", alt: "Carte du globe et relations internationales" },
  ],
  politics: [
    { path: "/media/photos/politics/parliament-hemicycle.webp", alt: "L'hémicycle du parlement en session" },
    { path: "/media/photos/politics/government-press.webp", alt: "Tribune officielle du gouvernement" },
    { path: "/media/photos/politics/election-campaign.webp", alt: "Bureau de vote et scrutin républicain" },
  ],
  "social-dialogue": [
    { path: "/media/photos/politics/social-dialogue-table.webp", alt: "Table de réunion et concertation sociale" },
  ],
  "pension-reform": [
    { path: "/media/photos/politics/social-dialogue-table.webp", alt: "Négociations autour de la réforme des retraites" },
    { path: "/media/photos/politics/parliament-hemicycle.webp", alt: "Débats parlementaires sur les retraites" },
  ],
  budget: [
    { path: "/media/photos/politics/social-dialogue-table.webp", alt: "Graphiques et documents financiers du budget" },
    { path: "/media/photos/politics/government-press.webp", alt: "Annonce du projet de loi de finances" },
  ],
  economy: [
    { path: "/media/photos/politics/social-dialogue-table.webp", alt: "Statistiques économiques" },
    { path: "/media/photos/generic/paris-skyline.webp", alt: "Quartier d'affaires et économie" },
  ],
  health: [
    { path: "/media/photos/science/laboratory.webp", alt: "Personnel en soins médicaux" },
  ],
  education: [
    { path: "/media/photos/politics/government-press.webp", alt: "Ministère de l'Éducation nationale" },
  ],
  justice: [
    { path: "/media/photos/politics/government-press.webp", alt: "Conférence de presse au ministère de la Justice" },
  ],
  weather: [
    { path: "/media/photos/weather/heatwave-city.webp", alt: "Ville sous un fort ensoleillement" },
  ],
  heatwave: [
    { path: "/media/photos/weather/heatwave-city.webp", alt: "Alerte canicule et fortes chaleurs en ville" },
  ],
  cybersecurity: [
    { path: "/media/photos/tech/server-room.webp", alt: "Baies de serveurs sécurisées" },
  ],
  ai: [
    { path: "/media/photos/tech/ai-network.webp", alt: "Représentation schématique d'un réseau neuronal" },
    { path: "/media/photos/tech/server-room.webp", alt: "Salle de serveurs haute performance pour l'IA" },
  ],
  "data-center": [
    { path: "/media/photos/tech/data-center.webp", alt: "Allée de serveurs dans un centre de données" },
    { path: "/media/photos/tech/server-room.webp", alt: "Serveurs informatiques" },
  ],
  sport: [
    { path: "/media/photos/sport/stadium.webp", alt: "Terrain de sport et tribune" },
    { path: "/media/photos/sport/sports-arena.webp", alt: "Complexe sportif" },
  ],
  football: [
    { path: "/media/photos/sport/football-match.webp", alt: "Action de jeu lors d'un match de football" },
    { path: "/media/photos/sport/stadium.webp", alt: "Stade de football" },
  ],
  science: [
    { path: "/media/photos/science/laboratory.webp", alt: "Équipement scientifique de laboratoire" },
    { path: "/media/photos/science/research-lab.webp", alt: "Recherche en laboratoire" },
  ],
  space: [
    { path: "/media/photos/science/space-exploration.webp", alt: "Satellite en orbite spatiale" },
  ],
  climate: [
    { path: "/media/photos/weather/heatwave-city.webp", alt: "Impact du climat et météo" },
    { path: "/media/photos/science/research-lab.webp", alt: "Analyses scientifiques climatiques" },
  ],
  culture: [
    { path: "/media/photos/culture/art-exhibition.webp", alt: "Visiteurs dans une galerie d'art" },
    { path: "/media/photos/culture/cinema-hall.webp", alt: "Salle de cinéma" },
  ],
  cinema: [
    { path: "/media/photos/culture/cinema-hall.webp", alt: "Écran et sièges de cinéma" },
  ],
  music: [
    { path: "/media/photos/culture/concert-stage.webp", alt: "Scène de concert éclairée" },
  ],
  generic: [
    { path: "/media/photos/generic/paris-skyline.webp", alt: "Vue générale éditoriale" },
    { path: "/media/photos/generic/research-lab.webp", alt: "Bureau de rédaction et recherche" },
  ],
};

const LOCAL_STOCK_BY_CATEGORY: Record<string, LocalStockEntry[]> = {
  france: [
    { path: "/media/photos/france/paris-skyline.webp", alt: "Vue générale en France" },
    { path: "/media/photos/france/national-assembly.webp", alt: "Assemblée nationale française" },
    { path: "/media/photos/france/heatwave-city.webp", alt: "Actualités en France" },
    { path: "/media/photos/france/french-village.webp", alt: "Village français" },
  ],
  international: [
    { path: "/media/photos/diplomacy/world-flags.webp", alt: "Relations internationales et pays" },
    { path: "/media/photos/diplomacy/diplomacy-summit.webp", alt: "Actualité diplomatique mondiale" },
  ],
  tech: [
    { path: "/media/photos/tech/data-center.webp", alt: "Technologie et innovation" },
    { path: "/media/photos/tech/ai-network.webp", alt: "Intelligence artificielle et numérique" },
  ],
  sport: [
    { path: "/media/photos/sport/stadium.webp", alt: "Actualité sportive" },
    { path: "/media/photos/sport/football-match.webp", alt: "Compétitions de sport" },
  ],
  politique: [
    { path: "/media/photos/politics/parliament-hemicycle.webp", alt: "Actualité politique" },
    { path: "/media/photos/politics/government-press.webp", alt: "Déclarations politiques officielles" },
  ],
  science: [
    { path: "/media/photos/science/laboratory.webp", alt: "Actualité scientifique" },
    { path: "/media/photos/science/research-lab.webp", alt: "Recherche scientifique" },
  ],
  culture: [
    { path: "/media/photos/culture/cinema-hall.webp", alt: "Événements culturels" },
    { path: "/media/photos/culture/concert-stage.webp", alt: "Art et spectacles" },
  ],
};

type ArticleForResolution = Pick<Article, "id" | "slug" | "title" | "category" | "tags" | "sourceName" | "sourceUrl" | "imageUrl" | "imageAlt" | "imageCredit" | "imageSource" | "imageKind"> & { excerpt?: string };

// ── Helpers ──────────────────────────────────────────

function stableHash(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function pickEntry(entries: LocalStockEntry[], seed: string): LocalStockEntry {
  return entries[stableHash(seed) % entries.length];
}

// ── Public API ───────────────────────────────────────

export function validateCandidateImage(image: { url: string; width?: number; height?: number; alt?: string }): boolean {
  if (!image.url || !/^https:\/\//i.test(image.url)) {
    return false;
  }

  const BLOCKED_PATTERNS = [
    /logo/i,
    /favicon/i,
    /icon/i,
    /pixel/i,
    /tracking/i,
    /spacer/i,
    /blank/i,
    /placeholder/i,
    /banner/i,
    /badge/i,
    /avatar/i,
    /profile/i,
    /author/i,
    /button/i,
    /sprite/i,
    /loading/i,
    /ad[s]?\b/i,
    /advertisement/i,
    /publicite/i,
    /watermark/i,
    /stock/i,
    /shutterstock/i,
    /getty/i,
    /istock/i,
    /vector/i,
    /illustration/i,
    /graphic/i
  ];

  if (BLOCKED_PATTERNS.some(p => p.test(image.url) || (image.alt && p.test(image.alt)))) {
    return false;
  }

  const width = image.width ?? 800;
  const height = image.height ?? 600;

  if (width < 400 || height < 300) {
    return false;
  }

  const ratio = width / height;
  if (ratio < 1.1) {
    return false;
  }

  return true;
}

export function buildImageSearchQuery(article: Pick<Article, "title" | "category" | "tags" | "sourceName" | "excerpt">): string {
  const theme = getEditorialImageTheme({
    title: article.title,
    tags: article.tags,
    category: article.category,
    sourceName: article.sourceName,
    excerpt: article.excerpt,
  });

  const themePrompts: Record<string, string> = {
    nato: "NATO summit defense spending Europe diplomacy flags meeting",
    defense: "defense spending military flags meeting summit parliament",
    diplomacy: "diplomacy summit international flags negotiation meeting conference",
    ukraine: "Ukraine Kyiv city streets emergency services",
    war: "military war conflict combat vehicle smoke flags",
    "middle-east": "Middle East city streets flags conflict diplomacy",
    international: "international flags globe map diplomacy world summit",
    politics: "parliament hemicycle government politician conference press",
    "social-dialogue": "social dialogue unions government unions meeting",
    "pension-reform": "French pension reform government unions protest meeting",
    budget: "government budget finance papers minister building",
    economy: "economy finance market building stock trade office",
    health: "healthcare hospital laboratory medical research doctors",
    education: "school university classroom books students learning",
    justice: "courtroom justice scales law judge gavel court",
    weather: "weather sky forecast rain storm sun clouds",
    heatwave: "France heatwave city summer weather sun alert",
    cybersecurity: "cybersecurity computer hacking security server room network",
    ai: "artificial intelligence data center server room technology chip",
    "data-center": "data center server room technology servers cables",
    sport: "sports athletics arena competition track runner",
    football: "football stadium match lights field team training",
    science: "science research laboratory experiment microscope adn",
    space: "space exploration rocket launch satellite stars planet",
    climate: "climate environment nature green energy emissions co2",
    culture: "art gallery museum painting exhibition culture",
    cinema: "cinema hall movie screen camera film theater",
    music: "music concert stage instrument singer band performance",
    generic: "news reporter camera microphone press conference room"
  };

  const themeKeywords = theme ? (themePrompts[theme] ?? "") : "";
  
  const cleanTitle = (article.title ?? "")
    .replace(/[^\w\s\d]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 3 && !/^(avec|pour|dans|plus|sous|dans|sans|mais|donc|comme|bobo|news|rubrique|actualité|actualités|rubriques|rubrique|rubrique)$/i.test(w))
    .slice(0, 5)
    .join(" ");

  return `${cleanTitle} ${themeKeywords}`.trim().slice(0, 150);
}

export async function resolveBestArticleImage(article: ArticleForResolution): Promise<ImageResolution> {
  const category = article.category;
  const imageUrl = normalizeArticleImageUrl(article.imageUrl);
  const theme = getEditorialImageTheme({
    title: article.title,
    tags: article.tags,
    slug: article.slug,
    category,
    sourceName: article.sourceName,
    excerpt: article.excerpt,
  }) || "generic";
  const altBase = article.imageAlt?.trim() || article.title || `Illustration éditoriale pour ${category}`;

  // Les photos récupérées depuis les flux servent uniquement de référence
  // documentaire. Le rendu public utilise toujours notre bibliothèque locale.
  const localEditorialImage = getLocalEditorialImage(article);
  if (localEditorialImage) {
    return {
      imageUrl: localEditorialImage.imageUrl,
      imageAlt: localEditorialImage.alt || altBase,
      imageCredit: "Illustration éditoriale Bobo News",
      imageSource: "bobo-news-editorial",
      imageKind: "generated",
      imageTheme: theme,
      confidence: 100,
      provider: "local",
    };
  }

  // 1. Image réelle déjà présente (cas de secours uniquement)
  if (imageUrl) {
    const isLocal = imageUrl.startsWith("/") || imageUrl.includes("localhost") || imageUrl.includes("bobo-news.com");
    return {
      imageUrl,
      imageAlt: altBase,
      imageCredit: article.imageCredit,
      imageSource: article.imageSource || (isLocal ? "local" : "source"),
      imageKind: (article.imageKind as ArticleImageKind) || (isLocal ? "specific" : "source"),
      imageTheme: theme,
      confidence: 100,
      provider: isLocal ? "local" : "rss",
    };
  }

  // 2. OpenGraph / Twitter Card
  if (article.sourceUrl) {
    try {
      const { extractOpenGraphImage } = await import("./server/og-image");
      const og = await extractOpenGraphImage(article.sourceUrl);
      if (og && og.url && validateCandidateImage(og)) {
        return {
          imageUrl: og.url,
          imageAlt: og.alt || altBase,
          imageCredit: undefined,
          imageSource: og.source,
          imageKind: "source",
          imageTheme: theme,
          confidence: 80,
          provider: "opengraph",
        };
      }
    } catch (e) {
      console.error("[OG Resolution Error]", e);
    }
  }

  // 3. API d'images (Google, Unsplash, Pexels, Wikimedia)
  try {
    const { searchArticleImage } = await import("./server/image-search");
    const result = await searchArticleImage(article.title, article.tags, article.category);
    if (result && result.url && validateCandidateImage(result)) {
      let confidence = 70;
      if (result.source === "google") confidence = 85;
      else if (result.source === "unsplash" || result.source === "pexels") confidence = 80;
      else if (result.source === "wikimedia") confidence = 75;

      return {
        imageUrl: result.url,
        imageAlt: result.alt || altBase,
        imageCredit: result.credit,
        imageSource: result.source,
        imageKind: "stock",
        imageTheme: theme,
        confidence,
        provider: result.source,
      };
    }
  } catch (e) {
    console.error("[API Search Error]", e);
  }

  // 4. Image locale éditoriale par thème
  const localStock = getLocalEditorialImage(article);
  if (localStock && localStock.imageUrl) {
    return {
      imageUrl: localStock.imageUrl,
      imageAlt: localStock.alt || altBase,
      imageCredit: localStock.credit,
      imageSource: "local",
      imageKind: "stock",
      imageTheme: theme,
      confidence: 50,
      provider: "local",
    };
  }

  // 5. Fallback final : ne JAMAIS retourner de data:image SVG
  const genericEntries = LOCAL_STOCK_BY_THEME.generic ?? [];
  if (genericEntries.length > 0) {
    const genericSeed = [article.id, article.slug, article.category, ...(article.tags ?? []), article.title].filter(Boolean).join("|");
    const entry = pickEntry(genericEntries, genericSeed);
    return {
      imageUrl: entry.path,
      imageAlt: entry.alt || altBase,
      imageCredit: entry.credit,
      imageSource: "local",
      imageKind: "stock",
      imageTheme: theme,
      confidence: 40,
      provider: "local",
    };
  }

  return {
    imageUrl: null,
    imageAlt: altBase,
    imageKind: "fallback",
    imageTheme: theme,
    confidence: 0,
    provider: "fallback",
  };
}

export async function searchStockImage(
  query: string,
  _config?: { unsplashKey?: string; pexelsKey?: string },
): Promise<ImageResolution | null> {
  try {
    const { searchArticleImage } = await import("./server/image-search");
    const result = await searchArticleImage(query);
    if (result && result.url && validateCandidateImage(result)) {
      return {
        imageUrl: result.url,
        imageAlt: result.alt,
        imageCredit: result.credit,
        imageSource: result.source,
        imageKind: "stock",
        imageTheme: "generic",
        confidence: 70,
        provider: result.source,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function getLocalEditorialImage(
  article: Pick<Article, "id" | "slug" | "title" | "category" | "tags" | "sourceName"> & { excerpt?: string },
): ArticleFallbackImage | undefined {
  const category = article.category;
  const seed = [article.id, article.slug, article.category, ...(article.tags ?? []), article.title].filter(Boolean).join("|");

  const theme = getEditorialImageTheme({
    title: article.title,
    tags: article.tags,
    slug: article.slug,
    category,
    sourceName: article.sourceName,
    excerpt: article.excerpt,
  });

  const editorialPhoto = EDITORIAL_PHOTO_BY_THEME[theme ?? ""] ?? EDITORIAL_PHOTO_BY_THEME[category];
  if (editorialPhoto) {
    return buildFallbackImage(editorialPhoto, category, 0);
  }

  const themeEntries = theme ? (LOCAL_STOCK_BY_THEME[theme] ?? []) : [];
  if (themeEntries.length > 0) {
    const entry = pickEntry(themeEntries, seed + theme);
    return buildFallbackImage(entry, category, 0);
  }

  const categoryEntries = LOCAL_STOCK_BY_CATEGORY[category] ?? [];
  if (categoryEntries.length > 0) {
    const entry = pickEntry(categoryEntries, seed);
    return buildFallbackImage(entry, category, 1);
  }

  // Fallback générique pour toute catégorie non listée
  const genericEntries = LOCAL_STOCK_BY_THEME.generic ?? [];
  if (genericEntries.length > 0) {
    const entry = pickEntry(genericEntries, seed);
    return buildFallbackImage(entry, "france" as CategorySlug, 2);
  }

  return undefined;
}

// ── Internal helpers ─────────────────────────────────

const CATEGORY_ACCENT: Record<string, string> = {
  france: "bg-blue-500",
  international: "bg-indigo-500",
  politique: "bg-rose-500",
  tech: "bg-cyan-500",
  sport: "bg-emerald-500",
  science: "bg-violet-500",
  culture: "bg-amber-500",
  defense: "bg-red-500",
};

const CATEGORY_LABEL: Record<string, string> = {
  france: "France",
  international: "International",
  politique: "Politique",
  tech: "Tech",
  sport: "Sport",
  science: "Science",
  culture: "Culture",
  defense: "Défense",
};

function buildFallbackImage(
  entry: LocalStockEntry,
  category: CategorySlug,
  fallbackIndex: number,
): ArticleFallbackImage {
  return {
    id: `local-stock-${category}-${fallbackIndex}`,
    category,
    variant: `local-stock-${fallbackIndex}`,
    label: CATEGORY_LABEL[category] ?? category,
    alt: entry.alt,
    imageUrl: entry.path,
    className: "bg-cover bg-center",
    accent: CATEGORY_ACCENT[category] ?? "bg-neutral-500",
    themes: [],
  };
}

function normalizeArticleImageUrl(src?: string) {
  const trimmed = src?.trim();
  if (!trimmed) return undefined;
  if (/\/(?:logo|favicon)(?:[._/-]|$)/i.test(trimmed) || /(?:^|[._/-])(?:pixel|tracking|spacer|blank)(?:[._/-]|$)/i.test(trimmed)) return undefined;
  if (/^http:\/\//i.test(trimmed)) return trimmed.replace(/^http:/i, "https:");
  if (trimmed.startsWith("data:image/svg+xml")) return undefined;
  if (trimmed.startsWith("https://") || trimmed.startsWith("/") || trimmed.startsWith("data:image/")) return trimmed;
  return undefined;
}
