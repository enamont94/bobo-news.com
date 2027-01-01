import "server-only";

import { getApiBaseUrl } from "./server/worker-url";


/** Appel administrateur au Worker (jeton ADMIN_SECRET, jamais exposé au navigateur). */
export async function callWorkerAdmin<T>(path: string, init: RequestInit = {}, timeoutMs = 15000): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return { ok: false, status: 503, data: { error: "ADMIN_SECRET absent sur le serveur." } as T & { error?: string } };
  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...init,
      headers: { accept: "application/json", "content-type": "application/json", Authorization: `Bearer ${secret}`, ...(init.headers ?? {}) },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = (await response.json().catch(() => ({}))) as T & { error?: string };
    return { ok: response.ok, status: response.status, data };
  } catch (error) {
    return { ok: false, status: 502, data: { error: error instanceof Error ? error.message : "Worker injoignable." } as T & { error?: string } };
  }
}
