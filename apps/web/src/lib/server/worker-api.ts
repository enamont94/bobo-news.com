export type WorkerCallResult<T = unknown> = {
  ok: boolean;
  status: number;
  data: T | null;
  rawText: string;
  error?: string;
  message?: string;
};

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

function getApiBaseUrl(): string {
  return (
    process.env.BOBONEWS_API_URL ??
    process.env.NEXT_PUBLIC_BOBONEWS_API_URL ??
    process.env.VITE_BOBONEWS_API_URL ??
    DEFAULT_API_URL
  ).replace(/\/$/, "");
}

function getSecret(): string | undefined {
  return process.env.ADMIN_SECRET;
}

export async function safeParseWorkerResponse<T = unknown>(response: Response): Promise<WorkerCallResult<T>> {
  const rawText = await response.text();
  let data: T | null = null;

  if (rawText.trim().length > 0) {
    try {
      data = JSON.parse(rawText) as T;
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      data,
      rawText,
      error: "WORKER_REQUEST_FAILED",
      message:
        typeof data === "object" && data && "message" in data
          ? String((data as Record<string, unknown>).message)
          : typeof data === "object" && data && "error" in data
            ? String((data as Record<string, unknown>).error)
            : rawText || `Worker returned HTTP ${response.status}`,
    };
  }

  return {
    ok: true,
    status: response.status,
    data,
    rawText,
  };
}

export async function callWorker<T = unknown>(
  path: string,
  options?: RequestInit
): Promise<WorkerCallResult<T>> {
  const apiUrl = getApiBaseUrl();
  const secret = getSecret();

  if (!apiUrl) {
    return {
      ok: false,
      status: 500,
      data: null,
      rawText: "",
      error: "MISSING_BOBONEWS_API_URL",
      message: "La variable serveur BOBONEWS_API_URL est absente.",
    };
  }

  if (!secret) {
    return {
      ok: false,
      status: 500,
      data: null,
      rawText: "",
      error: "MISSING_ADMIN_SECRET",
      message: "La variable serveur ADMIN_SECRET est absente.",
    };
  }

  try {
    const url = `${apiUrl}${path}`;
    const headers: Record<string, string> = {
      accept: "application/json",
      Authorization: `Bearer ${secret}`,
    };

    if (options?.body) {
      headers["content-type"] = "application/json";
    }

    const response = await fetch(url, {
      ...options,
      headers: {
        ...headers,
        ...(options?.headers as Record<string, string> ?? {}),
      },
      cache: "no-store",
    });

    return await safeParseWorkerResponse<T>(response);
  } catch (error) {
    return {
      ok: false,
      status: 502,
      data: null,
      rawText: "",
      error: "WORKER_NETWORK_ERROR",
      message: error instanceof Error ? error.message : "Impossible de contacter le Worker.",
    };
  }
}
