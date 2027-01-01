type WorkerSettings = {
  BOBONEWS_API_URL?: string;
  NEXT_PUBLIC_BOBONEWS_API_URL?: string;
  VITE_BOBONEWS_API_URL?: string;
};

const defaultOrigin = "https://bobonews-automation.nessimrami123.workers.dev";

export function resolveWorkerUrl(settings: WorkerSettings): string {
  const raw = settings.BOBONEWS_API_URL ?? settings.NEXT_PUBLIC_BOBONEWS_API_URL ??
    settings.VITE_BOBONEWS_API_URL ?? defaultOrigin;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("URL du Worker invalide");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || raw.includes("?") || raw.includes("#") ||
      !(url.protocol === "https:" || (local && url.protocol === "http:"))) {
    throw new Error("URL du Worker non autorisée");
  }
  return url.href.replace(/\/+$/, "");
}

export function getApiBaseUrl(): string {
  return resolveWorkerUrl({
    BOBONEWS_API_URL: process.env.BOBONEWS_API_URL,
    NEXT_PUBLIC_BOBONEWS_API_URL: process.env.NEXT_PUBLIC_BOBONEWS_API_URL,
    VITE_BOBONEWS_API_URL: process.env.VITE_BOBONEWS_API_URL,
  });
}
