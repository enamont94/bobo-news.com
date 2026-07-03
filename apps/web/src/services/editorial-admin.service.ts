const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

export type WorkerArticle = {
  id?: string | number;
  title?: string;
  slug?: string;
  category?: string;
  published_at?: string;
  quality_score?: number;
};

export type WorkerDraft = {
  id?: string | number;
  cluster_id?: string | number;
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  category?: string;
  status?: string;
  quality_score?: number;
  created_at?: string;
  updated_at?: string;
  published_at?: string;
};

export type WorkerCluster = {
  id?: string | number;
  title?: string;
  category?: string;
  status?: string;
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

export async function getEditorialDraftById(id: string | number) {
  const errors: string[] = [];
  const draft = await fetchAdminWorker<WorkerDraft>(`/drafts/${encodeURIComponent(String(id))}`, errors);

  return {
    draft,
    errors,
  };
}

export async function publishEditorialDraft(input: { id?: string | number; slug?: string }) {
  if (!input.id && !input.slug) {
    return {
      ok: false,
      message: "Identifiant de draft manquant.",
    } satisfies EditorialMutationResult;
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

async function mutateAdminWorker<T extends { ok?: boolean; changed?: number }>(
  path: string,
  body: Record<string, unknown>,
  messages: {
    successMessage: string;
    emptyChangeMessage?: string;
  },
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
    });

    const payload = await safeJson<T & { error?: string }>(response);

    if (!response.ok || payload?.ok === false) {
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
      message: error instanceof Error ? error.message : "Erreur inconnue.",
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
