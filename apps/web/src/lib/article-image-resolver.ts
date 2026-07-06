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
    { path: "/media/editorial/defense/nato-summit.svg", alt: "Sommet diplomatique OTAN" },
    { path: "/media/editorial/defense/flags-meeting.svg", alt: "Réunion avec drapeaux internationaux" },
    { path: "/media/editorial/defense/strategic-map.svg", alt: "Carte stratégique militaire" },
    { path: "/media/editorial/defense/european-security.svg", alt: "Sécurité européenne" },
  ],
  diplomacy: [
    { path: "/media/editorial/diplomacy/summit-table.svg", alt: "Table de sommet diplomatique" },
    { path: "/media/editorial/diplomacy/negotiation.svg", alt: "Salle de négociation" },
  ],
  geopolitics: [
    { path: "/media/editorial/geopolitics/world-map.svg", alt: "Carte du monde et relations internationales" },
    { path: "/media/editorial/diplomacy/summit-table.svg", alt: "Sommet diplomatique" },
  ],
  "politics-reform": [
    { path: "/media/editorial/politics/reform-documents.svg", alt: "Documents de réforme" },
    { path: "/media/editorial/politics/reform-assembly.svg", alt: "Assemblée parlementaire" },
  ],
  "politics-parliament": [
    { path: "/media/editorial/politics/hemicycle.svg", alt: "Hémicycle" },
    { path: "/media/editorial/politics/reform-assembly.svg", alt: "Assemblée" },
  ],
  "politics-budget": [
    { path: "/media/editorial/politics/budget-charts.svg", alt: "Graphiques budgétaires" },
  ],
  "politics-election": [
    { path: "/media/editorial/politics/election-urn.svg", alt: "Scrutin et élection" },
  ],
  "social-dialogue": [
    { path: "/media/editorial/politics/social-dialogue.svg", alt: "Concertation sociale" },
  ],
  politics: [
    { path: "/media/editorial/politics/hemicycle.svg", alt: "Vie politique" },
    { path: "/media/editorial/politics/reform-assembly.svg", alt: "Assemblée" },
  ],
  ai: [
    { path: "/media/editorial/ai/data-center.svg", alt: "Centre de données IA" },
    { path: "/media/editorial/ai/server-room.svg", alt: "Salle serveurs" },
    { path: "/media/editorial/ai/neural-network.svg", alt: "Réseau de neurones" },
  ],
  cybersecurity: [
    { path: "/media/editorial/cybersecurity/server-room.svg", alt: "Sécurité informatique" },
  ],
  software: [
    { path: "/media/editorial/software/interface.svg", alt: "Interface numérique" },
    { path: "/media/editorial/tech/datacenter.svg", alt: "Centre de données" },
  ],
  football: [
    { path: "/media/editorial/sport/football.svg", alt: "Match de football" },
    { path: "/media/editorial/sport/stadium.svg", alt: "Stade sportif" },
  ],
  athletics: [
    { path: "/media/editorial/sport/athletics.svg", alt: "Compétition sportive" },
    { path: "/media/editorial/sport/stadium.svg", alt: "Stade" },
  ],
  space: [
    { path: "/media/editorial/space/satellite.svg", alt: "Satellite spatial" },
  ],
  research: [
    { path: "/media/editorial/research/laboratory.svg", alt: "Laboratoire de recherche" },
    { path: "/media/editorial/science/microscope.svg", alt: "Microscope laboratoire" },
  ],
  health: [
    { path: "/media/editorial/health/medical.svg", alt: "Soins médicaux" },
  ],
  climate: [
    { path: "/media/editorial/climate/weather.svg", alt: "Météo et climat" },
  ],
  weather: [
    { path: "/media/editorial/climate/weather.svg", alt: "Météo et climat" },
  ],
  cinema: [
    { path: "/media/editorial/culture/cinema.svg", alt: "Salle de cinéma" },
  ],
  music: [
    { path: "/media/editorial/culture/music-concert.svg", alt: "Concert de musique" },
  ],
  literature: [
    { path: "/media/editorial/culture/books.svg", alt: "Livres et littérature" },
  ],
  art: [
    { path: "/media/editorial/culture/art-exhibition.svg", alt: "Exposition d'art" },
    { path: "/media/editorial/culture/museum.svg", alt: "Musée" },
  ],
  society: [
    { path: "/media/editorial/society/protest.svg", alt: "Manifestation sociale" },
  ],
  education: [
    { path: "/media/editorial/education/school.svg", alt: "Établissement scolaire" },
  ],
  justice: [
    { path: "/media/editorial/justice/court.svg", alt: "Palais de justice" },
  ],
  economy: [
    { path: "/media/editorial/economy/stocks.svg", alt: "Économie et marchés" },
  ],
  media: [
    { path: "/media/editorial/media/newsroom.svg", alt: "Rédaction et médias" },
  ],
};

const LOCAL_STOCK_BY_CATEGORY: Record<string, LocalStockEntry[]> = {
  france: [
    { path: "/media/editorial/france/cityscape.svg", alt: "Ville française" },
    { path: "/media/editorial/france/institution.svg", alt: "Institution française" },
  ],
  international: [
    { path: "/media/editorial/international/summit.svg", alt: "Sommet international" },
    { path: "/media/editorial/diplomacy/summit-table.svg", alt: "Diplomatie" },
  ],
  tech: [
    { path: "/media/editorial/tech/datacenter.svg", alt: "Technologie" },
    { path: "/media/editorial/ai/server-room.svg", alt: "Innovation" },
  ],
  sport: [
    { path: "/media/editorial/sport/stadium.svg", alt: "Sport" },
  ],
  politique: [
    { path: "/media/editorial/politics/hemicycle.svg", alt: "Politique" },
    { path: "/media/editorial/politics/reform-assembly.svg", alt: "Vie politique" },
  ],
  science: [
    { path: "/media/editorial/science/microscope.svg", alt: "Science" },
    { path: "/media/editorial/research/laboratory.svg", alt: "Recherche" },
  ],
  culture: [
    { path: "/media/editorial/culture/stage.svg", alt: "Culture" },
    { path: "/media/editorial/culture/museum.svg", alt: "Arts" },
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
  if (/^http:\/\//i.test(trimmed)) return undefined;
  if (/\/(?:logo|favicon)(?:[._/-]|$)/i.test(trimmed) || /(?:^|[._/-])(?:pixel|tracking|spacer|blank)(?:[._/-]|$)/i.test(trimmed)) return undefined;
  if (trimmed.startsWith("https://") || trimmed.startsWith("/") || trimmed.startsWith("data:image/")) return trimmed;
  return undefined;
}
