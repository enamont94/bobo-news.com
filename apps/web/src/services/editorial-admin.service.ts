import { MIN_PUBLISHED_ARTICLE_CHARACTERS } from "@/lib/editorial-rules";
import { logArticleValidation, validateArticleForPublication } from "@/lib/article-validation";
import { generatedArticles } from "@/data/articles.generated";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";
export const MIN_PUBLISHABLE_ARTICLE_CHARACTERS = MIN_PUBLISHED_ARTICLE_CHARACTERS;

export type WorkerArticle = {
  id?: string | number;
  title?: string;
  slug?: string;
  category?: string;
  published_at?: string;
  quality_score?: number;
  image_url?: string;
  image_alt?: string;
  image_source?: string;
  image_kind?: string;
};

export type WorkerDraft = {
  id?: string | number;
  cluster_id?: string | number;
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  tags?: string;
  category?: string;
  status?: string;
  quality_score?: number;
  created_at?: string;
  updated_at?: string;
  published_at?: string;
  image_url?: string;
  image_alt?: string;
  image_credit?: string;
  image_source?: string;
  image_query?: string;
  image_prompt?: string;
  image_kind?: string;
  content_length?: number;
  publication_blocked_reason?: string;
};

export type WorkerCluster = {
  id?: string | number;
  title?: string;
  main_title?: string;
  category?: string;
  status?: string;
  score?: number;
  item_count?: number;
  created_at?: string;
};

export type WorkerStatus = Record<string, unknown> & {
  ok?: boolean;
};

export type EditorialMutationResult = {
  ok: boolean;
  message: string;
  changed?: number;
};

export type EditorialPipelineData = {
  articles: WorkerArticle[];
  drafts: WorkerDraft[];
  publishableDrafts: WorkerDraft[];
  fallbackDrafts: WorkerDraft[];
  clusters: WorkerCluster[];
  pendingClusters: WorkerCluster[];
  statuses: {
    ingest?: WorkerStatus;
    cluster?: WorkerStatus;
    draft?: WorkerStatus;
    publish?: WorkerStatus;
  };
  errors: string[];
};

export async function getEditorialPipelineData(): Promise<EditorialPipelineData> {
  const errors: string[] = [];
  const [articles, drafts, clusters, ingestStatus, clusterStatus, draftStatus, publishStatus] = await Promise.all([
    fetchPublicWorker<WorkerArticle[]>("/articles", errors),
    fetchAdminWorker<WorkerDraft[]>("/drafts", errors),
    fetchAdminWorker<WorkerCluster[]>("/clusters", errors),
    fetchAdminWorker<WorkerStatus>("/ingest/status", errors),
    fetchAdminWorker<WorkerStatus>("/cluster/status", errors),
    fetchAdminWorker<WorkerStatus>("/draft/status", errors),
    fetchAdminWorker<WorkerStatus>("/publish/status", errors),
  ]);

  const safeDrafts = drafts ?? [];
  const safeClusters = clusters ?? [];

  const localArticles: WorkerArticle[] = generatedArticles.map((article) => ({
    id: article.id,
    title: article.title,
    slug: article.slug,
    category: article.category,
    published_at: article.publishedAt,
    quality_score: article.score,
    image_url: article.imageUrl,
    image_alt: article.imageAlt,
    image_source: article.imageSource,
    image_kind: article.imageKind,
  }));
  const articleBySlug = new Map<string, WorkerArticle>();
  for (const article of [...(articles ?? []), ...localArticles]) {
    const slug = String(article.slug ?? article.id ?? "");
    if (slug && !articleBySlug.has(slug)) articleBySlug.set(slug, article);
  }

  return {
    articles: [...articleBySlug.values()],
    drafts: safeDrafts,
    publishableDrafts: safeDrafts.filter((draft) => draft.status === "draft" && (draft.quality_score ?? 0) >= 70 && getDraftContentLength(draft) >= MIN_PUBLISHABLE_ARTICLE_CHARACTERS && hasUsableDraftImage(draft)),
    fallbackDrafts: safeDrafts.filter((draft) => draft.status === "draft" && draft.quality_score === 45),
    clusters: safeClusters,
    pendingClusters: safeClusters.filter((cluster) => ["pending", "open"].includes(String(cluster.status ?? "").toLowerCase())),
    statuses: {
      ingest: ingestStatus,
      cluster: clusterStatus,
      draft: draftStatus,
      publish: publishStatus,
    },
    errors,
  };
}

export async function getEditorialDraftById(id: string | number) {
  const errors: string[] = [];
  const draft = await fetchAdminWorker<WorkerDraft>(`/drafts/${encodeURIComponent(String(id))}`, errors);

  return {
    draft,
    errors,
  };
}

export function getDraftContentLength(draft?: WorkerDraft) {
  // Note technique : la colonne content_length n'existe que dans article_drafts,
  // pas dans articles. On ne l'invente pas si absente. On calcule la longueur
  // depuis le vrai champ contenu (content) en fallback, cote TypeScript.
  return draft?.content_length ?? draft?.content?.trim().length ?? 0;
}

export function hasUsableDraftImage(draft?: WorkerDraft) {
  return Boolean(draft?.image_url?.trim() && draft.image_alt?.trim() && draft.image_kind !== "fallback");
}

export async function publishEditorialDraft(input: { id?: string | number; slug?: string }) {
  if (!input.id && !input.slug) {
    return {
      ok: false,
      message: "Identifiant de draft manquant.",
    } satisfies EditorialMutationResult;
  }

  const draftLookup = input.id ? await getEditorialDraftById(input.id) : undefined;
  const draft = draftLookup?.draft;
  const contentLength = getDraftContentLength(draft);

  if (draft && ((draft.quality_score ?? 0) < 70 || contentLength < MIN_PUBLISHABLE_ARTICLE_CHARACTERS || !hasUsableDraftImage(draft))) {
    return {
      ok: false,
      message: getPublicationBlockedMessage(draft, contentLength),
    } satisfies EditorialMutationResult;
  }

  if (draft) {
    const validation = logArticleValidation(draft.slug, validateArticleForPublication({
      title: draft.title,
      slug: draft.slug,
      excerpt: draft.excerpt,
      category: draft.category,
      content: draft.content,
      imageUrl: draft.image_url,
      imageAlt: draft.image_alt,
      imageCredit: draft.image_credit,
      imageSource: draft.image_source,
      imageKind: draft.image_kind,
      publishedAt: draft.published_at,
    }));
    if (!validation.ok) {
      return {
        ok: false,
        message: `Publication bloquée : ${validation.issues.filter((issue) => issue.severity === "error").map((issue) => issue.message).join(" ")}`,
      } satisfies EditorialMutationResult;
    }
  }

  const payload = {
    ...(input.id ? { id: Number(input.id) } : {}),
    ...(input.slug ? { slug: input.slug } : {}),
  };

  return mutateAdminWorker<{ ok?: boolean; changed?: number }>("/publish", payload, {
    successMessage: "Le draft a ete publie.",
    emptyChangeMessage: "Aucun draft n'a ete publie.",
  });
}

function getPublicationBlockedMessage(draft: WorkerDraft, contentLength: number) {
  if ((draft.quality_score ?? 0) < 70) {
    return "Ce draft n'est pas publiable : il s'agit d'un fallback ou d'un contenu editorial insuffisant.";
  }

  if (contentLength < MIN_PUBLISHABLE_ARTICLE_CHARACTERS) {
    return `Article trop court : ${contentLength} caracteres. Minimum requis : 10 000 caracteres.`;
  }

  if (!hasUsableDraftImage(draft)) {
    return "Image absente ou non conforme.";
  }

  return "Publication bloquée : critères non remplis.";
}
export async function regenerateEditorialDraft(input: { clusterId?: string | number }) {
  if (!input.clusterId) {
    return {
      ok: false,
      message: "Cluster manquant pour la regeneration.",
    } satisfies EditorialMutationResult;
  }

  const clusterId = String(input.clusterId);
  return mutateAdminWorker<{ ok?: boolean }>(`/draft?cluster_id=${encodeURIComponent(clusterId)}&force=1`, {
    cluster_id: clusterId,
    force: 1,
  }, {
    successMessage: "La regeneration du draft a ete demandee.",
  });
}

export async function generateEditorialDraft(input: { category: string; limit?: number }) {
  const pipeline = await getEditorialPipelineData();
  const limit = Math.max(1, Math.min(input.limit ?? 1, 1));
  const cluster = pickBestClusterForCategory(pipeline.clusters, pipeline.drafts, input.category);

  if (!cluster) {
    return {
      ok: false,
      message: `Aucun cluster disponible pour ${input.category}.`,
    } satisfies EditorialMutationResult;
  }

  return mutateAdminWorker<{ ok?: boolean; queued?: boolean; cluster_id?: number }>(
    `/draft?cluster_id=${encodeURIComponent(String(cluster.id))}&force=1`,
    {
      cluster_id: String(cluster.id),
      force: 1,
      category: input.category,
      limit,
    },
    {
      successMessage: `Un draft a ete mis en file d'attente pour ${input.category}.`,
    },
  );
}

export type RepairResultDetail = {
  title: string;
  slug: string;
  status: string;
  contentLengthBefore: number;
  contentLengthAfter: number;
  imageKindBefore: string | null;
  imageKindAfter: string | null;
  imageUrlBefore: string | null;
  imageUrlAfter: string | null;
  publicationBlockedReasonBefore: string | null;
  publicationBlockedReasonAfter: string | null;
  publicConforming: boolean;
  wouldPublish: boolean;
};

export type RepairFailure = {
  slug: string;
  step: string;
  reason: string;
};

export type RepairResult = {
  ok: boolean;
  success?: boolean;
  stage?: string;
  dryRun: boolean;
  durationMs?: number;
  timeBudgetMs?: number;
  stoppedEarly?: boolean;
  openRouterOutage?: string | null;
  candidatesTotal?: number;
  processedCount: number;
  analyzedCount?: number;
  tooShortCount?: number;
  contentRepairedCount?: number;
  imageRepairedCount?: number;
  repairedCount: number;
  blockedCount: number;
  skippedCount?: number;
  failedCount?: number;
  failures?: RepairFailure[];
  reasons: Record<string, number>;
  details: RepairResultDetail[];
  error?: string;
};

const EMPTY_REPAIR_RESULT: Omit<RepairResult, "ok" | "dryRun" | "error"> = {
  processedCount: 0,
  repairedCount: 0,
  blockedCount: 0,
  reasons: {},
  details: [],
  failures: [],
};

// Timeout cote Next : budget Worker (90 s max) + marge reseau. L'interface ne
// doit jamais rester bloquee sur "Réparation en cours...".
const REPAIR_WORKER_BUDGET_MS = 100_000;
const REPAIR_FETCH_TIMEOUT_MS = 150_000;

export async function repairExistingArticles(payload: {
  dryRun: boolean;
  limit: number;
  category?: string;
  repairContent: boolean;
  repairImages: boolean;
  publishIfValid: boolean;
  timeBudgetMs?: number;
}): Promise<RepairResult> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/admin/editorial/repair-existing`, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${getAdminSecret()}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        timeBudgetMs: REPAIR_WORKER_BUDGET_MS,
        ...payload,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(REPAIR_FETCH_TIMEOUT_MS),
    });

    const result = await response.json().catch(() => null) as RepairResult | null;

    if (!result) {
      return {
        ...EMPTY_REPAIR_RESULT,
        ok: false,
        dryRun: payload.dryRun,
        error: `Le Worker a retourne une reponse non JSON (HTTP ${response.status}).`,
      };
    }

    if (!response.ok || result.ok === false) {
      return {
        ...EMPTY_REPAIR_RESULT,
        ...result,
        ok: false,
        dryRun: payload.dryRun,
        error: result.error ?? `Erreur ${response.status}`,
      };
    }

    return result;
  } catch (error) {
    const isTimeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      ...EMPTY_REPAIR_RESULT,
      ok: false,
      dryRun: payload.dryRun,
      error: isTimeout
        ? `La reparation a depasse le delai maximal de ${Math.round(REPAIR_FETCH_TIMEOUT_MS / 1000)} secondes. Relancez avec une limite d'articles plus faible.`
        : error instanceof Error
          ? error.message
          : "Erreur inconnue.",
    };
  }
}

export type GenerateMissingResultDetailCategory = {
  target: number;
  before: number;
  generated: number;
  published: number;
  blocked: number;
  after: number;
  missing: number;
};

export type GenerateMissingResultDetailArticle = {
  title: string;
  slug: string;
  category: string;
  contentLength: number;
  image_kind: string | null;
  image_url: string | null;
};

export type GenerateMissingResultBlockedArticle = {
  title: string;
  category: string;
  reason: string;
  contentLength: number;
  image_kind: string | null;
};

export type GenerateMissingResult = {
  ok: boolean;
  dryRun: boolean;
  date: string;
  targetPerCategory: number;
  targetTotal: number;
  publishedBefore: number;
  publishedNow: number;
  publishedAfter: number;
  missingAfter: number;
  categories: Record<string, GenerateMissingResultDetailCategory>;
  publishedArticles: GenerateMissingResultDetailArticle[];
  blockedArticles: GenerateMissingResultBlockedArticle[];
  error?: string;
};

export async function generateMissingArticles(payload: {
  date?: string;
  targetPerCategory?: number;
  dryRun?: boolean;
  categories?: string[];
  forceGenerate?: boolean;
  forceImageResolve?: boolean;
  publishIfValid?: boolean;
}): Promise<GenerateMissingResult> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/admin/editorial/generate-missing`, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${getAdminSecret()}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const result = await response.json() as GenerateMissingResult;
    if (!response.ok) {
      return {
        ok: false,
        dryRun: payload.dryRun !== false,
        date: "",
        targetPerCategory: 2,
        targetTotal: 15,
        publishedBefore: 0,
        publishedNow: 0,
        publishedAfter: 0,
        missingAfter: 15,
        categories: {},
        publishedArticles: [],
        blockedArticles: [],
        error: result.error ?? `Erreur ${response.status}`,
      };
    }
    return result;
  } catch (error) {
    return {
      ok: false,
      dryRun: payload.dryRun !== false,
      date: "",
      targetPerCategory: 2,
      targetTotal: 15,
      publishedBefore: 0,
      publishedNow: 0,
      publishedAfter: 0,
      missingAfter: 15,
      categories: {},
      publishedArticles: [],
      blockedArticles: [],
      error: error instanceof Error ? error.message : "Erreur inconnue.",
    };
  }
}

function getApiBaseUrl() {
  return (process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? process.env.VITE_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}

function getAdminSecret() {
  const token = process.env.ADMIN_SECRET;

  if (!token) {
    throw new Error("ADMIN_SECRET absent sur le serveur.");
  }

  return token;
}

async function fetchPublicWorker<T>(path: string, errors: string[]) {
  return fetchWorker<T>(path, errors);
}

async function fetchAdminWorker<T>(path: string, errors: string[]) {
  const token = process.env.ADMIN_SECRET;

  if (!token) {
    errors.push(`ADMIN_SECRET absent: ${path} non charge`);
    return undefined;
  }

  return fetchWorker<T>(path, errors, {
    authorization: `Bearer ${token}`,
  });
}

async function fetchWorker<T>(path: string, errors: string[], headers?: HeadersInit) {
  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      signal: AbortSignal.timeout(20_000),
      headers: {
        accept: "application/json",
        ...headers,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      errors.push(`${path} retourne ${response.status}`);
      return undefined;
    }

    return (await response.json()) as T;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    errors.push(`${path}: ${message}`);
    return undefined;
  }
}

export async function mutateAdminWorker<T extends { ok?: boolean; changed?: number }>(
  path: string,
  body: Record<string, unknown>,
  messages: {
    successMessage: string;
    emptyChangeMessage?: string;
  },
  signal?: AbortSignal,
): Promise<EditorialMutationResult> {
  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${getAdminSecret()}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal,
    });

    const payload = await safeJson<T & { error?: string }>(response);

    if (!response.ok || !payload || payload.ok === false) {
      return {
        ok: false,
        message: payload?.error ?? `Le worker a retourne ${response.status}.`,
      };
    }

    if (typeof payload?.changed === "number" && payload.changed < 1) {
      return {
        ok: false,
        message: messages.emptyChangeMessage ?? "Aucune modification n'a ete appliquee.",
        changed: payload.changed,
      };
    }

    return {
      ok: true,
      message: messages.successMessage,
      changed: payload?.changed,
    };
  } catch (error) {
    return {
      ok: false,
      message: signal?.aborted ? "Le service n’a pas confirmé la publication dans le délai prévu. Vérifiez l’état de l’article avant de relancer." : error instanceof Error ? error.message : "Erreur inconnue.",
    };
  }
}

async function safeJson<T>(response: Response) {
  try {
    return (await response.json()) as T;
  } catch {
    return undefined;
  }
}

function pickBestClusterForCategory(clusters: WorkerCluster[], drafts: WorkerDraft[], category: string) {
  const normalizedCategory = normalizeEditorialCategory(category);
  const draftedClusterIds = new Set(
    drafts
      .map((draft) => Number(draft.cluster_id))
      .filter((clusterId) => Number.isFinite(clusterId)),
  );

  return [...clusters]
    .filter((cluster) => normalizeEditorialCategory(cluster.category) === normalizedCategory)
    .filter((cluster) => !draftedClusterIds.has(Number(cluster.id)))
    .sort((left, right) => {
      const itemDelta = (right.item_count ?? 0) - (left.item_count ?? 0);
      if (itemDelta !== 0) {
        return itemDelta;
      }

      const scoreDelta = (right.score ?? 0) - (left.score ?? 0);
      if (scoreDelta !== 0) {
        return scoreDelta;
      }

      return new Date(String(right.created_at ?? 0)).getTime() - new Date(String(left.created_at ?? 0)).getTime();
    })[0];
}

function normalizeEditorialCategory(value?: string) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}
