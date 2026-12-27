import { CATEGORY_REGISTRY, resolveCategory } from "@bobo/categories";
import { articlesMock } from "@/data/articles.mock";
import { articleLongForm } from "@/data/articles-content";
import { cleanEditorialMarkdown, frenchTitleCase } from "@/lib/editorial-text";
import { getArticleImage, hasRealArticleImage, isValidArticleImageUrl, normalizeArticleImageKind, normalizeArticleImageUrl } from "@/lib/article-image";
import { isArticleLongEnough, isArticlePublishable, isArticleVisible } from "@/lib/editorial-rules";
import {
  calculateReadingTime,
  generateSlug,
  getArticleEditorialSignals,
  normalizeArticleStatus,
  normalizeBadge,
  normalizeCategory,
} from "@/lib/article-utils";
import type { Article, CategorySlug } from "@/lib/types";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

// Catégories : registre officiel partagé (@bobo/categories).
const categoryApiLabels = Object.fromEntries(CATEGORY_REGISTRY.map((c) => [c.id, c.label])) as Record<CategorySlug, string>;

// Ne conserve côté public que les articles réellement publiables (>= 10 000 caractères, image, etc.).
const mockArticlesStore: Article[] = articlesMock.map(normalizeArticle).filter(isArticlePublishable);


export type ArticleWriteInput = Partial<Omit<Article, "id" | "readingTime">> & {
  id?: string;
  title: string;
};

type ApiArticle = {
  id?: string | number;
  content_length?: number | string | null;
  reading_time?: number | string | null;
  video_url?: string;
  author_name?: string;
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  sections?: unknown;
  sources?: Array<{ title?: string; url?: string; source_name?: string; sourceName?: string; published_at?: string }>;
  image_url?: string;
  imageUrl?: string;
  thumbnail?: string;
  image?: string;
  ogImage?: string;
  og_image?: string;
  image_alt?: string;
  imageAlt?: string;
  image_credit?: string;
  imageCredit?: string;
  image_source?: string;
  imageSource?: string;
  image_kind?: string;
  imageKind?: string;
  source_name?: string;
  source_url?: string;
  seo_title?: string;
  seo_description?: string;
  tags?: string | string[];
  category?: string;
  quality_score?: number;
  score?: number;
  created_at?: string;
  published_at?: string;
  scheduled_at?: string;
  updated_at?: string;
  status?: string;
  source_table?: "articles" | "article_drafts";
  publication_blocked_reason?: string;
  sensitive_approval?: "required" | "approved";
  forced_publication?: boolean | number;
  forced_publication_reason?: string;
  generation_model?: string;
  generation_attempts?: number;
  failure_reason?: string;
  failure_message?: string;
  last_generation_error?: string;
};

type ApiArticleResponse = ApiArticle | {
  ok?: boolean;
  article?: ApiArticle;
  data?: ApiArticle;
  value?: ApiArticle;
};

export async function getAllArticles() {
  const apiArticles = await fetchApiArticles();
  const sourceArticles = apiArticles ?? [];
  return Promise.all(sourceArticles.map(enrichArticleImage));
}

export async function getPublicArticles() {
  return (await getAllArticles()).filter(isArticleVisible);
}

export async function getPublishedArticles() {
  return getPublicArticles();
}

export async function getHomepageData() {
  const published = await getPublishedArticles();
  const recentCandidates = published
    .filter((article) => (article.score ?? 0) >= 70 && hoursSince(article) <= 48)
    .sort(byScoreThenFreshness);
  const heroCandidates = recentCandidates.length
    ? recentCandidates
    : published.filter((article) => (article.score ?? 0) >= 70).sort(byScoreThenFreshness);
  // À la une : de préférence un article illustré.
  const hero = heroCandidates.find((article) => isArticleLongEnough(article.content) && hasRealArticleImage(article))
    ?? heroCandidates.find((article) => isArticleLongEnough(article.content)) ?? heroCandidates.find(hasRealArticleImage) ?? heroCandidates[0];
  const featured = published.filter((article) => (article.score ?? 0) >= 70).sort(byScoreThenFreshness).slice(0, 10);
  const latest = [...published].sort(byFreshness).slice(0, 12);
  const trending = published
    .filter((article) => (article.score ?? 0) >= 70)
    .sort((a, b) => (b.tags?.length ?? 0) - (a.tags?.length ?? 0) || byScoreThenFreshness(a, b))
    .slice(0, 6);
  const categoryResults = (Object.keys(categoryApiLabels) as CategorySlug[]).map((category) => [
    category,
    published.filter((article) => article.category === category).sort(byEditorialRelevance),
  ] as const);

  return { hero, featured, latest, trending, categoryResults };
}

export async function getArticleBySlug(slug: string) {
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    warnDev("Article detail requested without a slug.");
    return undefined;
  }

  const apiArticle = await fetchApiArticleBySlug(slug);

  if (apiArticle === null) return undefined;

  if (apiArticle !== undefined && apiArticle !== null && apiArticle.slug === slug) {
    return enrichArticleImage(apiArticle);
  }

  return undefined;
}

export async function getArticleById(id: string) {
  const article = (await getAllArticles()).find((article) => article.id === id);
  return article ? enrichArticleImage(article) : undefined;
}

export async function getPublicArticlesByCategory(category: CategorySlug) {
  const apiArticles = await fetchApiArticles(category);
  const source = await Promise.all((apiArticles ?? []).map(enrichArticleImage));

  return source
    .filter((article) => article.category.toLowerCase() === category.toLowerCase())
    .sort(byEditorialRelevance);
}

export async function getArticlesByCategory(category: CategorySlug) {
  return getPublicArticlesByCategory(category);
}

export function isPublicArticleValid(article: Article): boolean {
  return isArticlePublishable(article);
}

export function getCategorySlug(category?: string): CategorySlug {
  return normalizeCategory(category);
}

export async function searchArticles(query: string) {
  const normalizedQuery = query.trim().toLocaleLowerCase("fr-FR");

  if (!normalizedQuery) {
    return getLatestArticles(6);
  }

  const serverResults = await fetchJson<ApiArticle[]>(`/articles/search?q=${encodeURIComponent(query.trim().slice(0, 120))}&limit=50`);
  if (Array.isArray(serverResults)) {
    return Promise.all(serverResults.map(mapApiArticle).filter(isArticleVisible).map(enrichArticleImage));
  }

  const queryTokens = tokenize(normalizedQuery);

  return (await getPublishedArticles())
    .map((article) => {
      const haystack = [article.title, article.excerpt, article.content, article.category, ...(article.tags ?? [])]
        .join(" ")
        .toLocaleLowerCase("fr-FR");

      const titleHaystack = article.title.toLocaleLowerCase("fr-FR");
      const haystackTokens = tokenize(haystack);

      // Exact match in title (highest relevance)
      if (titleHaystack.includes(normalizedQuery)) {
        return { article, score: 100 };
      }

      // Token overlap scoring
      let matchCount = 0;
      for (const token of queryTokens) {
        if (haystackTokens.some((ht) => ht.includes(token) || token.includes(ht))) {
          matchCount++;
        }
      }

      if (matchCount === 0) return null;

      const matchRatio = matchCount / queryTokens.length;
      const freshness = article.publishedAt ? Math.min(50, (Date.now() - new Date(article.publishedAt).getTime()) / (3600 * 1000)) : 50;
      const score = Math.round(matchRatio * 80 + (50 - freshness) + (article.score ?? 0) / 5);

      return { article, score };
    })
    .filter((item): item is { article: Article; score: number } => item !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 50)
    .map((item) => item.article);
}

function tokenize(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2);
}

export async function getHomeHeroArticle() {
  const published = await getPublishedArticles();
  const recentCandidates = published
    .filter((article) => (article.score ?? 0) >= 70 && hoursSince(article) <= 48)
    .sort(byScoreThenFreshness);

  // Le flux peut rester calme plus de 48 heures. Dans ce cas, la page
  // d'accueil doit conserver une Une à partir du meilleur article publié.
  const candidates = recentCandidates.length
    ? recentCandidates
    : published
        .filter((article) => (article.score ?? 0) >= 70)
        .sort(byScoreThenFreshness);

  // On privilégie un article complet (>= 10 000 caractères) pour le hero public :
  // pas d'article visuellement trop court mis en avant. Si aucun n'est encore
  // conforme (données legacy courtes), on retombe sur le meilleur pour ne pas
  // laisser un hero vide.
  return candidates.find((article) => isArticleLongEnough(article.content)) ?? candidates[0];
}

export async function getFeaturedArticles(limit = 6) {
  return (await getPublishedArticles())
    .filter((article) => (article.score ?? 0) >= 70)
    .sort(byScoreThenFreshness)
    .slice(0, limit);
}

/** Articles publiés depuis moins de `hours` heures, du plus récent au plus ancien. */
export async function getRecentArticles(hours = 24) {
  return (await getPublishedArticles()).filter((article) => hoursSince(article) <= hours).sort(byFreshness);
}

export async function getLatestArticles(limit = 10) {
  return (await getPublishedArticles()).sort(byFreshness).slice(0, limit);
}

export async function getTimelineItems(limit = 7) {
  return (await getPublishedArticles())
    .filter((article) => hoursSince(article) <= 48)
    .sort(byFreshness)
    .slice(0, limit);
}

export async function getTrendingArticles(limit = 4) {
  return (await getPublishedArticles())
    .filter((article) => (article.score ?? 0) >= 70)
    .sort((a, b) => {
      const tagDelta = (b.tags?.length ?? 0) - (a.tags?.length ?? 0);
      return tagDelta || byScoreThenFreshness(a, b);
    })
    .slice(0, limit);
}

export async function getRelatedArticles(articleId: string, limit = 3) {
  const article = await getArticleById(articleId);

  if (!article) {
    return [];
  }

  if (article.relatedArticles?.length) {
    const related = await Promise.all(article.relatedArticles.map((slug) => getArticleBySlug(slug)));
    const relatedBySlug = related.filter((candidate): candidate is Article => Boolean(candidate));

    if (relatedBySlug.length >= limit) {
      return relatedBySlug.slice(0, limit);
    }
  }

  return (await getPublishedArticles())
    .filter((candidate) => candidate.id !== article.id && candidate.category === article.category)
    .sort(byScoreThenFreshness)
    .slice(0, limit);
}

export async function getAdminArticles() {
  const apiArticles = await fetchAdminApiArticles();
  return mergeWithLocalArticles(apiArticles);
}

export type AdminArticleStats = {
  published: number;
  drafts: number;
  scheduled: number;
  errors: number;
  missingImages: number;
  total: number;
  upcoming: Array<{ id: string; title: string; category: string; scheduled_at: string | null }>;
  /** Contrôle qualité de tous les articles publiés (absent sur un worker ancien). */
  quality?: {
    publishedArticles: number;
    conforming: number;
    blocked: number;
    tooShort: number;
    stockImage: number;
    fallbackImage: number;
    missingImage: number;
  };
};

export function getAdminArticleStats() {
  return fetchAdminJson<AdminArticleStats>("/articles/admin/stats");
}

export async function getAdminArticleById(id: string) {
  const apiArticle = await fetchAdminApiArticleById(id);
  return apiArticle ?? undefined;
}

export function createArticleMock(data: ArticleWriteInput) {
  return normalizeArticle({
    ...data,
    id: data.id ?? `mock-${Date.now()}`,
    slug: data.slug ?? generateSlug(data.title),
    excerpt: data.excerpt ?? "",
    content: data.content ?? "",
    category: normalizeCategory(data.category),
    status: normalizeArticleStatus(data.status),
    imageUrl: normalizeArticleImageUrl(data.imageUrl),
    imageAlt: data.imageAlt,
    imageCredit: data.imageCredit,
    imageSource: data.imageSource,
    imageKind: normalizeArticleImageKind(data.imageKind, Boolean(data.imageUrl)),
    publishedAt: data.publishedAt,
    readingTime: calculateReadingTime(data.content),
  } as Article);
}

export function updateArticleMock(id: string, data: Partial<Article>) {
  const existing = getPublishedMockArticles().find((article) => article.id === id);

  if (!existing) {
    return undefined;
  }

  return normalizeArticle({
    ...existing,
    ...data,
    id: existing.id,
    slug: data.slug ?? existing.slug,
    readingTime: calculateReadingTime(data.content ?? existing.content, existing.readingTime),
  });
}

async function fetchApiArticles(category?: CategorySlug) {
  const categoryParam = category ? `&category=${encodeURIComponent(category)}` : "";
  // Le catalogue public peut contenir beaucoup d'archives. La homepage et la
  // recherche n'ont pas besoin de charger plusieurs milliers de lignes à
  // chaque rendu : on garde une fenêtre suffisamment large pour couvrir les
  // publications récentes sans bloquer le SSR.
  const searchParams = `?limit=500&summary=1${categoryParam}`;
  const payload = await fetchJson<ApiArticle[] | { value?: ApiArticle[]; articles?: ApiArticle[]; data?: ApiArticle[] }>(`/articles${searchParams}`);

  if (!payload) {
    return undefined;
  }

  const items = Array.isArray(payload) ? payload : payload?.articles ?? payload?.data ?? payload?.value ?? [];

  // Filtrage public : on n'expose jamais un article non conforme (trop court, etc.),
  // même s'il est marqué `published` côté base.
  return items.map(mapApiArticle).filter((article) => isArticleVisible(article) && Boolean(article.slug));
}

async function fetchApiArticleBySlug(slug: string) {
  const payload = await fetchArticleDetailPayload(slug);

  if (payload === null) {
    return null;
  }

  const item = unwrapApiArticle(payload);

  if (!item) {
    warnDev("Article API returned no usable article payload.", { slug, payload });
    return undefined;
  }

  const article = mapApiArticle(item);

  if (!article.content) {
    warnDev("Article API returned an article without content.", { slug, title: article.title });
  }

  // Un article non conforme (trop court, etc.) ne doit pas être exposé publiquement :
  // on le traite comme introuvable pour déclencher une 404 propre sur la page article.
  if (article.slug !== slug || !isArticleVisible(article)) {
    return null;
  }

  return article;
}

// Production : aucune donnée fictive. Si le Worker ne répond pas, la liste est vide.
function mergeWithLocalArticles(apiArticles?: Article[]) {
  const merged = apiArticles ?? [];
  const seen = new Set<string>();
  return merged.filter((article) => {
    if (seen.has(article.slug)) return false;
    seen.add(article.slug);
    return true;
  });
}

/** Brouillons sensibles des 7 derniers jours qui attendent une validation. */
export async function getSensitiveDrafts() {
  return (await fetchAdminApiArticles("?sensitive=1")) ?? [];
}

async function fetchAdminApiArticles(query = "") {
  const payload = await fetchAdminJson<ApiArticle[] | { value?: ApiArticle[]; articles?: ApiArticle[]; data?: ApiArticle[] }>(`/articles/admin${query}`);

  if (!payload) {
    return undefined;
  }

  const items = Array.isArray(payload) ? payload : payload?.articles ?? payload?.data ?? payload?.value ?? [];
  return items.map(mapApiArticle);
}

async function fetchAdminApiArticleById(id: string) {
  const payload = await fetchAdminJson<ApiArticleResponse>(`/articles/admin/${encodeURIComponent(id)}`);

  if (!payload) {
    return undefined;
  }

  const item = unwrapApiArticle(payload);
  return item ? mapApiArticle(item) : undefined;
}

async function fetchArticleDetailPayload(slug: string): Promise<ApiArticleResponse | null | undefined> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/articles/${encodeURIComponent(slug)}`, {
      headers: { accept: "application/json" },
      // Réutilisée 2 minutes : chaque affichage ne relit plus la base (quota D1 gratuit).
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(10000),
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      return undefined;
    }

    return (await response.json()) as ApiArticleResponse;
  } catch {
    return undefined;
  }
}

async function fetchJson<T>(path: string): Promise<T | undefined> {
  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      headers: { accept: "application/json" },
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      return undefined;
    }

    return (await response.json()) as T;
  } catch {
    return undefined;
  }
}

async function fetchAdminJson<T>(path: string): Promise<T | undefined> {
  const secret = process.env.ADMIN_SECRET;

  if (!secret) {
    warnDev("ADMIN_SECRET is missing for admin article API request.", { path });
    return undefined;
  }

  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${secret}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return undefined;
    }

    return (await response.json()) as T;
  } catch {
    return undefined;
  }
}

function getApiBaseUrl() {
  return (process.env.BOBONEWS_API_URL ?? process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? process.env.VITE_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}

function unwrapApiArticle(payload?: ApiArticleResponse) {
  if (!payload) {
    return undefined;
  }

  if ("article" in payload || "data" in payload || "value" in payload) {
    return payload.article ?? payload.data ?? payload.value;
  }

  return isApiArticle(payload) ? payload : undefined;
}

function isApiArticle(payload: ApiArticleResponse): payload is ApiArticle {
  const candidate = payload as ApiArticle;
  return Boolean(candidate.title || candidate.slug || candidate.content || candidate.excerpt);
}

/** Vidéo intégrable : lecteurs YouTube (sans cookie) ou Vimeo, ou fichier servi par le stockage média. */
function safeVideoUrl(value?: string) {
  if (!value) return undefined;
  return /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/|bobonews-automation\.[\w-]+\.workers\.dev\/media\/)/.test(value) ? value : undefined;
}

function mapApiArticle(item: ApiArticle): Article {
  const rawTitle = item.title?.trim() || "Article sans titre";
  const slug = item.slug || generateSlug(rawTitle);
  const title = frenchTitleCase(rawTitle);

  // Le corps rédigé par le Worker (chapô à part, paragraphes et intertitres)
  // fait foi. L'ancienne reconstruction à partir des sections mettait bout à
  // bout introduction, points clés, sections puis encore les points clés :
  // texte répétitif et intertitres scolaires. Elle ne sert plus que de
  // secours quand le corps est vide, ou pour les articles de démonstration.
  const apiSections = item.sections;
  const apiContent = item.content?.trim() ?? "";
  const longForm = articleLongForm[slug] || (apiContent ? undefined : apiSections) as typeof articleLongForm[string] | undefined;
  let content = apiContent || item.excerpt?.trim() || "";

  if (longForm && typeof longForm === "object") {
    const parts = [
      longForm.context,
      Array.isArray(longForm.facts) ? longForm.facts.join("\n\n") : "",
      longForm.perspective,
      Array.isArray(longForm.takeaway) ? longForm.takeaway.join("\n\n") : ""
    ].filter(Boolean);
    if (parts.length > 0) {
      content = parts.join("\n\n");
    }
  }
  content = cleanEditorialMarkdown(content);

  const category = mapApiCategory(item.category);
  const rawImageUrl = item.thumbnail ?? item.image ?? item.ogImage ?? item.og_image ?? item.image_url ?? item.imageUrl;
  const imageUrl = normalizeArticleImageUrl(rawImageUrl);
  const hasValidImage = isValidArticleImageUrl(imageUrl);
  const imageKind = normalizeArticleImageKind(item.image_kind ?? item.imageKind, hasValidImage);
  const imageAlt = item.image_alt ?? item.imageAlt ?? (hasValidImage ? title : undefined);
  const editorialSignals = getArticleEditorialSignals({
    id: String(item.id ?? item.slug ?? generateSlug(title)),
    title,
    slug,
    excerpt: item.excerpt?.trim() || content.split(/\n{2,}/)[0] || "",
    content,
    category,
    publishedAt: normalizeApiDate(item.published_at ?? item.created_at),
    scheduledAt: normalizeApiDate(item.scheduled_at),
    readingTime: readingTimeFor(content, item),
    status: "published",
  } as Article);
  const contentLength = content.trim().length;
  const status = normalizeArticleStatus(item.status);

  return normalizeArticle({
    id: String(item.id ?? item.slug ?? generateSlug(title)),
    title,
    slug: item.slug || generateSlug(title),
    excerpt: item.excerpt?.trim() || content.split(/\n{2,}/)[0] || "",
    content,
    category,
    thumbnail: normalizeArticleImageUrl(item.thumbnail),
    image: normalizeArticleImageUrl(item.image),
    ogImage: normalizeArticleImageUrl(item.ogImage ?? item.og_image),
    imageUrl,
    imageAlt,
    imageCredit: item.image_credit ?? item.imageCredit,
    imageSource: item.image_source ?? item.imageSource ?? (hasValidImage ? "source" : undefined),
    imageKind,
    sourceName: item.source_name,
    sourceUrl: item.source_url,
    sources: Array.isArray(item.sources)
      ? item.sources
        .map((source) => ({ title: source.title, url: source.url, sourceName: source.source_name ?? source.sourceName, publishedAt: source.published_at }))
        .filter((source) => source.sourceName || source.url)
      : undefined,
    videoUrl: safeVideoUrl(item.video_url),
    authorName: item.author_name?.trim() || undefined,
    publishedAt: normalizeApiDate(item.published_at ?? item.created_at),
    scheduledAt: normalizeApiDate(item.scheduled_at),
    updatedAt: normalizeApiDate(item.updated_at),
    readingTime: readingTimeFor(content, item),
    score: item.quality_score ?? item.score,
    status,
    sourceTable: item.source_table,
    publicationBlockedReason: item.publication_blocked_reason,
    sensitiveApproval: item.sensitive_approval,
    forcedPublication: Boolean(item.forced_publication),
    forcedPublicationReason: item.forced_publication_reason,
    generationModel: item.generation_model,
    generationAttempts: item.generation_attempts,
    failureReason: item.failure_reason ?? item.failure_message,
    lastGenerationError: item.last_generation_error,
    tags: normalizeTags(item.tags),
    seoTitle: item.seo_title?.trim() || `${title} - Bobo News`,
    seoDescription: item.seo_description?.trim() || item.excerpt,
    contentLength,
    editorialDepthScore: calculateEditorialDepthScore(contentLength, 0, content),
    ...editorialSignals,
  });
}

function normalizeTags(tags?: string | string[]) {
  if (Array.isArray(tags)) {
    return tags.map((tag) => tag.trim()).filter(Boolean);
  }

  return tags?.split(",").map((tag) => tag.trim()).filter(Boolean) ?? [];
}

function mapApiCategory(category?: string): CategorySlug {
  return resolveCategory(category ?? "") ?? normalizeCategory(category);
}

function normalizeApiDate(value?: string) {
  if (!value) {
    return undefined;
  }

  const iso = value.includes("T") ? value : value.replace(" ", "T");
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`;
}

function warnDev(message: string, context?: unknown) {
  if (process.env.NODE_ENV !== "production") {
    console.warn(`[Bobo News articles] ${message}`, context ?? "");
  }
}

function getPublishedMockArticles() {
  return [...mockArticlesStore];
}

async function enrichArticleImage(article: Article): Promise<Article> {
  if (article.slug === "israel-nomme-son-premier-ambassadeur-au-maroc-six-ans-apres-la-normalisation-29614") {
    return {
      ...article,
      imageUrl: "/images/diplomatie-maroc-israel.webp",
      imageAlt: "Drapeaux du Maroc et d’Israël sur deux mâts de table",
      imageKind: "generated",
      imageSource: "Bobo News (IA)",
      imageCredit: "Illustration générée par intelligence artificielle — Bobo News",
    };
  }
  // Le rendu public ne doit jamais relancer une recherche distante. Une image
  // déjà servie par notre médiathèque (ou validée par le pipeline Worker) est
  // conservée telle quelle. La recherche externe appartient au backend et au
  // workflow de publication, jamais au chargement d'une page.
  if (
    article.imageUrl &&
    isValidArticleImageUrl(article.imageUrl) &&
    article.imageUrl.startsWith("/media/")
  ) {
    return article;
  }

  // Image absente ou retirée : l'article s'affiche sans image (ArticleImage), jamais
  // une photo locale tirée de la rubrique, qui serait sans rapport avec le sujet.
  const resolved = getArticleImage(article);
  if (!resolved) return { ...article, imageUrl: undefined, imageCredit: undefined, imageSource: undefined };
  return {
    ...article,
    imageUrl: resolved.src,
    imageKind: resolved.imageKind,
    imageSource: resolved.imageSource,
    imageCredit: resolved.imageCredit ?? article.imageCredit,
    imageAlt: resolved.alt || article.title,
  };
}

function normalizeArticle(article: Article): Article {
  const editorialSignals = getArticleEditorialSignals(article);

  return {
    ...article,
    slug: article.slug || generateSlug(article.title),
    category: normalizeCategory(article.category),
    status: normalizeArticleStatus(article.status),
    badge: normalizeBadge(article.badge),
    content: article.content ?? "",
    readingTime: article.readingTime || calculateReadingTime(article.content),
    seoTitle: article.seoTitle ?? `${article.title} - Bobo News`,
    seoDescription: article.seoDescription ?? article.excerpt,
    contentLength: article.contentLength ?? article.content.trim().length,
    editorialDepthScore:
      article.editorialDepthScore ?? calculateEditorialDepthScore(article.contentLength ?? article.content.trim().length, 0, article.content),
    ...editorialSignals,
  };
}

function hoursSince(article: Article) {
  if (!article.publishedAt) {
    return Number.POSITIVE_INFINITY;
  }

  // Date.now() à chaque appel : une constante de module restait figée au démarrage du serveur.
  return (Date.now() - new Date(article.publishedAt).getTime()) / 3_600_000;
}

function byFreshness(a: Article, b: Article) {
  return new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime();
}

function byScoreThenFreshness(a: Article, b: Article) {
  const scoreA = a.score ?? 0;
  const scoreB = b.score ?? 0;

  if (scoreB !== scoreA) {
    return scoreB - scoreA;
  }

  return byFreshness(a, b);
}

function byEditorialRelevance(a: Article, b: Article) {
  const scoreA = editorialRelevanceScore(a);
  const scoreB = editorialRelevanceScore(b);

  if (scoreB !== scoreA) {
    return scoreB - scoreA;
  }

  return byScoreThenFreshness(a, b);
}

function editorialRelevanceScore(article: Article) {
  const freshness = article.freshnessScore ?? 0;
  const stalePenalty = article.category === "sport" && article.isStale ? 120 : 0;

  return freshness - stalePenalty;
}

function calculateEditorialDepthScore(contentLength: number, sourceCount: number, content: string) {
  const paragraphs = content.split(/\n{2,}/).map((paragraph) => paragraph.trim()).filter(Boolean).length;
  const lengthScore = Math.min(60, Math.round((contentLength / 5000) * 60));
  const sourceScore = Math.min(20, sourceCount * 5);
  const structureScore = Math.min(20, paragraphs * 4);

  return Math.max(0, Math.min(100, lengthScore + sourceScore + structureScore));
}


/**
 * Les listes de l'API n'envoient pas le texte complet : on estime alors la
 * durée de lecture depuis content_length (≈ 1 200 caractères par minute),
 * au lieu d'afficher « 1 min » pour tous les articles.
 */
function readingTimeFor(content: string, item: { content_length?: unknown; reading_time?: unknown }) {
  const declared = Number(item.reading_time);
  if (Number.isFinite(declared) && declared > 0) return Math.round(declared);
  const length = Number(item.content_length);
  if (content.trim().length < 400 && Number.isFinite(length) && length > 0) return Math.max(1, Math.ceil(length / 1200));
  return calculateReadingTime(content);
}
