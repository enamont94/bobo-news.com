const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

export type PipelineResult = {
  ok: boolean;
  message?: string;
  error?: string;
  failedStep?: string;
  [key: string]: unknown;
};

function getApiBaseUrl() {
  return (
    process.env.BOBONEWS_API_URL ??
    process.env.NEXT_PUBLIC_BOBONEWS_API_URL ??
    process.env.VITE_BOBONEWS_API_URL ??
    DEFAULT_API_URL
  ).replace(/\/$/, "");
}

function getSecret() {
  return process.env.ADMIN_SECRET;
}

export async function callPipelineEndpoint<T = PipelineResult>(
  path: string,
  options?: { method?: string; body?: unknown },
): Promise<T> {
  const secret = getSecret();
  if (!secret) {
    throw new Error("ADMIN_SECRET absent sur le serveur.");
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: options?.method ?? "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      Authorization: `Bearer ${secret}`,
    },
    body: options?.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => undefined)) as T & { error?: string } | undefined;

  if (!response.ok) {
    throw new Error(payload?.error ?? `Worker error ${response.status}`);
  }

  return (payload ?? {}) as T;
}
