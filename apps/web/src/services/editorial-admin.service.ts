const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

type WorkerArticle = {
  id?: string | number;
  title?: string;
  slug?: string;
  category?: string;
  published_at?: string;
};

type WorkerDraft = {
  id?: string | number;
  cluster_id?: string | number;
  title?: string;
  slug?: string;
  category?: string;
  status?: string;
  quality_score?: number;
  created_at?: string;
};

type WorkerCluster = {
  id?: string | number;
  title?: string;
  category?: string;
  status?: string;
  created_at?: string;
};

type WorkerStatus = Record<string, unknown> & {
  ok?: boolean;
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

  return {
    articles: articles ?? [],
    drafts: safeDrafts,
    publishableDrafts: safeDrafts.filter((draft) => draft.status === "draft" && draft.quality_score === 70),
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

function getApiBaseUrl() {
  return (process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? process.env.VITE_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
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
