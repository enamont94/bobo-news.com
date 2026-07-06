import { getFallbacksForCategory, type ArticleFallbackImage } from "@/data/image-fallbacks";
import { getEditorialImageTheme, type EditorialImageTheme } from "@/lib/editorial-theme";
import type { Article, ArticleImageKind, CategorySlug } from "@/lib/types";

export type ImageResolution = {
  imageUrl: string | null;
  imageAlt: string;
  imageCredit?: string;
  imageSource?: string;
  imageKind: ArticleImageKind;
  imageTheme?: EditorialImageTheme;
  confidence: number;
};

type LocalStockEntry = {
  path: string;
  alt: string;
  credit?: string;
};

const LOCAL_STOCK_BY_THEME: Record<string, LocalStockEntry[]> = {
  defense: [
    { path: "/media/photos/international/europe-security.webp", alt: "Sommet diplomatique OTAN" },
    { path: "/media/photos/international/diplomacy-summit.webp", alt: "Réunion avec drapeaux internationaux" },
    { path: "/media/photos/international/global-map.webp", alt: "Carte stratégique militaire" },
    { path: "/media/photos/international/world-flags.webp", alt: "Sécurité européenne" },
  ],
  diplomacy: [
    { path: "/media/photos/international/diplomacy-summit.webp", alt: "Table de sommet diplomatique" },
    { path: "/media/photos/international/world-flags.webp", alt: "Salle de négociation" },
  ],
  geopolitics: [
    { path: "/media/photos/international/global-map.webp", alt: "Carte du monde et relations internationales" },
    { path: "/media/photos/international/diplomacy-summit.webp", alt: "Sommet diplomatique" },
  ],
  "politics-reform": [
    { path: "/media/photos/politique/social-dialogue-table.webp", alt: "Documents de réforme" },
    { path: "/media/photos/politique/parliament-hemicycle.webp", alt: "Assemblée parlementaire" },
  ],
  "politics-parliament": [
    { path: "/media/photos/politique/parliament-hemicycle.webp", alt: "Hémicycle" },
    { path: "/media/photos/politique/government-press.webp", alt: "Assemblée" },
  ],
  "politics-budget": [
    { path: "/media/photos/politique/social-dialogue-table.webp", alt: "Graphiques budgétaires" },
  ],
  "politics-election": [
    { path: "/media/photos/politique/election-campaign.webp", alt: "Scrutin et élection" },
  ],
  "social-dialogue": [
    { path: "/media/photos/politique/social-dialogue-table.webp", alt: "Concertation sociale" },
  ],
  politics: [
    { path: "/media/photos/politique/parliament-hemicycle.webp", alt: "Vie politique" },
    { path: "/media/photos/politique/government-press.webp", alt: "Assemblée" },
  ],
  ai: [
    { path: "/media/photos/tech/ai-network.webp", alt: "Centre de données IA" },
    { path: "/media/photos/tech/server-room.webp", alt: "Salle serveurs" },
    { path: "/media/photos/tech/digital-interface.webp", alt: "Réseau de neurones" },
  ],
  cybersecurity: [
    { path: "/media/photos/tech/server-room.webp", alt: "Sécurité informatique" },
  ],
  software: [
    { path: "/media/photos/tech/digital-interface.webp", alt: "Interface numérique" },
    { path: "/media/photos/tech/data-center.webp", alt: "Centre de données" },
  ],
  football: [
    { path: "/media/photos/sport/football-match.webp", alt: "Match de football" },
    { path: "/media/photos/sport/stadium.webp", alt: "Stade sportif" },
  ],
  athletics: [
    { path: "/media/photos/sport/athletics-track.webp", alt: "Compétition sportive" },
    { path: "/media/photos/sport/sports-arena.webp", alt: "Stade" },
  ],
  space: [
    { path: "/media/photos/science/space-exploration.webp", alt: "Satellite spatial" },
  ],
  research: [
    { path: "/media/photos/science/research-lab.webp", alt: "Laboratoire de recherche" },
    { path: "/media/photos/science/microscope-analysis.webp", alt: "Microscope laboratoire" },
  ],
  health: [
    { path: "/media/photos/science/laboratory.webp", alt: "Soins médicaux" },
  ],
  climate: [
    { path: "/media/photos/france/heatwave-city.webp", alt: "Météo et climat" },
  ],
  weather: [
    { path: "/media/photos/france/heatwave-city.webp", alt: "Météo et climat" },
  ],
  cinema: [
    { path: "/media/photos/culture/cinema-hall.webp", alt: "Salle de cinéma" },
  ],
  music: [
    { path: "/media/photos/culture/concert-stage.webp", alt: "Concert de musique" },
  ],
  literature: [
    { path: "/media/photos/culture/library-books.webp", alt: "Livres et littérature" },
  ],
  art: [
    { path: "/media/photos/culture/art-exhibition.webp", alt: "Exposition d'art" },
    { path: "/media/photos/culture/cinema-hall.webp", alt: "Musée" },
  ],
  society: [
    { path: "/media/photos/france/french-village.webp", alt: "Manifestation sociale" },
  ],
  education: [
    { path: "/media/photos/france/national-assembly.webp", alt: "Établissement scolaire" },
  ],
  justice: [
    { path: "/media/photos/politique/government-press.webp", alt: "Palais de justice" },
  ],
  economy: [
    { path: "/media/photos/international/diplomacy-summit.webp", alt: "Économie et marchés" },
  ],
  media: [
    { path: "/media/photos/international/europe-security.webp", alt: "Rédaction et médias" },
  ],
};

const LOCAL_STOCK_BY_CATEGORY: Record<string, LocalStockEntry[]> = {
  france: [
    { path: "/media/photos/france/paris-skyline.webp", alt: "Ville française" },
    { path: "/media/photos/france/national-assembly.webp", alt: "Institution française" },
    { path: "/media/photos/france/heatwave-city.webp", alt: "Actualité française" },
    { path: "/media/photos/france/french-village.webp", alt: "France" },
  ],
  international: [
    { path: "/media/photos/international/diplomacy-summit.webp", alt: "Sommet international" },
    { path: "/media/photos/international/europe-security.webp", alt: "Sécurité internationale" },
    { path: "/media/photos/international/global-map.webp", alt: "Monde" },
    { path: "/media/photos/international/world-flags.webp", alt: "International" },
  ],
  tech: [
    { path: "/media/photos/tech/data-center.webp", alt: "Technologie" },
    { path: "/media/photos/tech/ai-network.webp", alt: "Innovation" },
    { path: "/media/photos/tech/server-room.webp", alt: "Tech" },
    { path: "/media/photos/tech/digital-interface.webp", alt: "Numérique" },
  ],
  sport: [
    { path: "/media/photos/sport/stadium.webp", alt: "Sport" },
    { path: "/media/photos/sport/football-match.webp", alt: "Football" },
    { path: "/media/photos/sport/athletics-track.webp", alt: "Athlétisme" },
    { path: "/media/photos/sport/sports-arena.webp", alt: "Compétition" },
  ],
  politique: [
    { path: "/media/photos/politique/parliament-hemicycle.webp", alt: "Politique" },
    { path: "/media/photos/politique/social-dialogue-table.webp", alt: "Vie politique" },
    { path: "/media/photos/politique/government-press.webp", alt: "Gouvernement" },
    { path: "/media/photos/politique/election-campaign.webp", alt: "Élections" },
  ],
  science: [
    { path: "/media/photos/science/laboratory.webp", alt: "Science" },
    { path: "/media/photos/science/research-lab.webp", alt: "Recherche" },
    { path: "/media/photos/science/space-exploration.webp", alt: "Espace" },
    { path: "/media/photos/science/microscope-analysis.webp", alt: "Laboratoire" },
  ],
  culture: [
    { path: "/media/photos/culture/cinema-hall.webp", alt: "Culture" },
    { path: "/media/photos/culture/concert-stage.webp", alt: "Arts" },
    { path: "/media/photos/culture/art-exhibition.webp", alt: "Exposition" },
    { path: "/media/photos/culture/library-books.webp", alt: "Littérature" },
  ],
};

type ArticleForResolution = Pick<Article, "id" | "slug" | "title" | "category" | "tags" | "sourceName" | "sourceUrl" | "imageUrl" | "imageAlt" | "imageCredit" | "imageSource" | "imageKind">;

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

function getConfidence(kind: ArticleImageKind): number {
  switch (kind) {
    case "specific": return 100;
    case "source": return 80;
    case "stock": return 60;
    case "generated": return 40;
    case "fallback": return 20;
  }
}

// ── Public API ───────────────────────────────────────

export function resolveBestArticleImage(article: ArticleForResolution): ImageResolution {
  const category = article.category;
  const imageUrl = normalizeArticleImageUrl(article.imageUrl);
  const theme = getEditorialImageTheme({
    title: article.title,
    tags: article.tags,
    slug: article.slug,
    category,
    sourceName: article.sourceName,
  });
  const altBase = article.imageAlt?.trim() || `Illustration éditoriale pour ${category}`;

  // 1. Image réelle fournie par l'article
  if (imageUrl) {
    return {
      imageUrl,
      imageAlt: altBase,
      imageCredit: article.imageCredit,
      imageSource: article.imageSource,
      imageKind: "source",
      imageTheme: theme ?? undefined,
      confidence: getConfidence("source"),
    };
  }

  // 2. OpenGraph / Twitter Card (si sourceUrl disponible — tentative serveur)
  // Cette étape est gérée côté serveur via extractOpenGraphImage().
  // Sur le client, on passe directement à l'étape suivante.

  // 3. API d'images éditoriales (si clés configurées)
  // Stub: l'appel API réel est serveur-only.

  // 4. Image locale éditoriale par thème
  const localStock = getLocalEditorialImage(article);
  if (localStock) {
    return {
      imageUrl: localStock.imageUrl,
      imageAlt: localStock.alt,
      imageCredit: localStock.credit,
      imageSource: "stock",
      imageKind: "stock",
      imageTheme: theme ?? undefined,
      confidence: getConfidence("stock"),
    };
  }

  // 5. Fallback local premium (inline SVG)
  const fallback = getFallbackImage(article);
  return {
    imageUrl: fallback.imageUrl,
    imageAlt: altBase,
    imageCredit: undefined,
    imageSource: "fallback",
    imageKind: "fallback",
    imageTheme: theme ?? undefined,
    confidence: getConfidence("fallback"),
  };
}

export function buildImageSearchQuery(article: Pick<Article, "title" | "category" | "tags" | "sourceName" | "excerpt">): { en: string; fr: string } {
  const theme = getEditorialImageTheme({
    title: article.title,
    tags: article.tags,
    category: article.category,
    sourceName: article.sourceName,
  });

  const parts: string[] = [];
  const frParts: string[] = [];

  if (article.title) parts.push(article.title);
  if (theme && !/^(politics|social)/.test(theme)) {
    parts.push(theme.replace(/-/g, " "));
    frParts.push(theme.replace(/-/g, " "));
  }
  if (article.tags?.length) {
    parts.push(article.tags.map((t) => t.replace(/-/g, " ")).join(" "));
  }
  if (article.sourceName) parts.push(article.sourceName);
  if (article.excerpt) parts.push(article.excerpt.slice(0, 80));

  const en = parts.filter(Boolean).join(" ").slice(0, 200);
  const fr = frParts.length ? frParts.join(" ") : en;

  return { en, fr };
}

export async function searchStockImage(
  _query: string,
  _config?: { unsplashKey?: string; pexelsKey?: string },
): Promise<ImageResolution | null> {
  // Stub: implémenter avec Unsplash / Pexels côté serveur quand les clés sont disponibles.
  // Ne jamais exposer les clés côté client.
  return null;
}

export function getLocalEditorialImage(
  article: Pick<Article, "id" | "slug" | "title" | "category" | "tags" | "sourceName">,
): ArticleFallbackImage | undefined {
  const category = article.category;
  const seed = [article.id, article.slug, article.category, ...(article.tags ?? []), article.title].filter(Boolean).join("|");

  const theme = getEditorialImageTheme({
    title: article.title,
    tags: article.tags,
    slug: article.slug,
    category,
    sourceName: article.sourceName,
  });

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

  return undefined;
}

export function getFallbackImage(
  article: Pick<Article, "id" | "slug" | "title" | "category" | "tags"> & { sourceName?: string },
): ArticleFallbackImage {
  const fallbacks = getFallbacksForCategory(article.category);
  const seed = [article.id, article.slug, article.category, ...(article.tags ?? []), article.title].filter(Boolean).join("|");
  const hash = stableHash(seed);

  const theme = getEditorialImageTheme({
    title: article.title,
    tags: article.tags,
    slug: article.slug,
    category: article.category,
    sourceName: article.sourceName,
  });

  if (theme) {
    const themed = fallbacks.filter((fallback) => fallback.themes.includes(theme));
    if (themed.length) {
      return themed[hash % themed.length] ?? themed[0];
    }
  }

  return fallbacks[hash % fallbacks.length] ?? fallbacks[0];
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
  if (trimmed.startsWith("https://") || trimmed.startsWith("/") || trimmed.startsWith("data:image/")) return trimmed;
  return undefined;
}
