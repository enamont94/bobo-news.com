import "server-only";

import { cache } from "react";
import { adSlots, adSlotsList } from "@/data/ad-slots";
import type { AdSlotConfig, AdSlotName } from "@/lib/types";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

type WorkerAdSlot = {
  id?: string;
  slot?: string;
  label?: string;
  location?: AdSlotConfig["location"];
  format?: AdSlotConfig["format"];
  status?: string;
  placeholder?: string;
  partner_name?: string;
  partnerName?: string;
  media_url?: string;
  mediaUrl?: string;
  media_type?: AdSlotConfig["mediaType"];
  mediaType?: AdSlotConfig["mediaType"];
  alt_text?: string;
  altText?: string;
  target_url?: string;
  targetUrl?: string;
  active?: number | boolean;
  imageUrl?: string;
  linkUrl?: string;
  width?: number;
  height?: number;
  aspectRatio?: string;
};

type WorkerAdSlotListResponse = WorkerAdSlot[] | { slots?: WorkerAdSlot[] };

type AdminMutationResult = {
  ok?: boolean;
  changed?: number;
  error?: string;
};

export type AnalyticsSummaryResponse = {
  ok?: boolean;
  range?: string;
  totals?: {
    pageViews?: number;
    anonymousPageViews?: number;
    sessions?: number;
    consentedVisitors?: number;
    adImpressions?: number;
    adClicks?: number;
    ctr?: number;
  };
  topPages?: Array<{ pagePath?: string; articleSlug?: string; views?: number; clicks?: number }>;
  topArticles?: Array<{ articleSlug?: string; title?: string; views?: number; clicks?: number }>;
  trafficSources?: Array<{ source?: string; visits?: number }>;
  geo?: Array<{ country?: string; region?: string; city?: string; sessions?: number; pageViews?: number; activeUsers?: number }>;
  devices?: Array<{ deviceType?: string; browser?: string; sessions?: number; pageViews?: number }>;
  ads?: Array<{ slotId?: string; impressions?: number; clicks?: number; ctr?: number }>;
  timeline?: Array<{ bucket?: string; pageViews?: number; sessions?: number }>;
  consent?: {
    analytics?: number;
    ads?: number;
  };
  audience?: {
    ageGender?: string;
  };
};

export type RealtimeAnalyticsResponse = {
  ok?: boolean;
  generatedAt?: string;
  activeVisitors?: number;
  identifiedVisitors?: number;
  anonymousVisitors?: number;
  pageViewsLast30Min?: number;
  perMinute?: Array<{ minute?: string; pageViews?: number }>;
  activePages?: Array<{ pagePath?: string; articleSlug?: string; title?: string; visitors?: number }>;
  recentEvents?: Array<{ pagePath?: string; country?: string; city?: string; deviceType?: string; referrer?: string; createdAt?: string }>;
  countries?: Array<{ country?: string; visitors?: number }>;
  sources?: Array<{ source?: string; visits?: number }>;
};

function getApiBaseUrl() {
  return (process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}

function getAdminSecret() {
  return process.env.ADMIN_SECRET ?? "";
}

function hasAdminSecret() {
  return Boolean(getAdminSecret());
}

function normalizeAdSlot(slot: WorkerAdSlot | AdSlotConfig): AdSlotConfig {
  const resolvedSlot = (slot.slot ?? slot.id ?? "homepage_top") as AdSlotName;
  const workerSlot = slot as WorkerAdSlot;
  const fallbackSlot = adSlots[resolvedSlot] ?? adSlots.homepage_top;
  const active = typeof slot.active === "boolean" ? slot.active : Number(slot.active ?? 0) > 0 || slot.status === "active";

  return {
    ...fallbackSlot,
    ...slot,
    id: resolvedSlot,
    slot: resolvedSlot,
    label: slot.label ?? fallbackSlot.label,
    placeholder: slot.placeholder ?? fallbackSlot.placeholder,
    active,
    status: active ? "active" : "inactive",
    partnerName: slot.partnerName ?? workerSlot.partner_name,
    mediaUrl: slot.mediaUrl ?? workerSlot.media_url ?? workerSlot.imageUrl,
    mediaType: slot.mediaType ?? workerSlot.media_type ?? (workerSlot.imageUrl ? "image" : undefined),
    altText: slot.altText ?? workerSlot.alt_text ?? fallbackSlot.altText,
    targetUrl: slot.targetUrl ?? workerSlot.target_url ?? workerSlot.linkUrl,
    imageUrl: slot.mediaUrl ?? workerSlot.media_url ?? workerSlot.imageUrl,
    linkUrl: slot.targetUrl ?? workerSlot.target_url ?? workerSlot.linkUrl,
    width: slot.width ?? fallbackSlot.width,
    height: slot.height ?? fallbackSlot.height,
    aspectRatio: slot.aspectRatio ?? fallbackSlot.aspectRatio,
  };
}

export const getPublicAdSlots = cache(async () => {
  try {
    const response = await fetchWorker<WorkerAdSlotListResponse>("/ads");
    const slots = Array.isArray(response) ? response : response?.slots ?? [];
    const normalized = slots.map(normalizeAdSlot);

    if (normalized.length > 0) {
      return normalized;
    }
  } catch {
    // Fall through to local defaults.
  }

  return adSlotsList.map((slot) => normalizeAdSlot(slot));
});

export const getPublicAdSlot = cache(async (slot: AdSlotName) => {
  const slots = await getPublicAdSlots();
  return slots.find((candidate) => candidate.slot === slot) ?? normalizeAdSlot(adSlots[slot]);
});

export async function getAdminAdSlots() {
  if (!hasAdminSecret()) {
    return adSlotsList.map((slot) => normalizeAdSlot(slot));
  }

  try {
    const response = await fetchWorker<WorkerAdSlotListResponse>("/ads", true);
    const slots = Array.isArray(response) ? response : response?.slots ?? [];
    return slots.length > 0 ? slots.map(normalizeAdSlot) : adSlotsList.map((slot) => normalizeAdSlot(slot));
  } catch {
    return adSlotsList.map((slot) => normalizeAdSlot(slot));
  }
}

export async function saveAdminAdSlot(slot: AdSlotConfig) {
  if (!hasAdminSecret()) {
    return {
      ok: false,
      error: "ADMIN_SECRET absent sur le serveur.",
    } satisfies AdminMutationResult;
  }

  return mutateWorker<AdminMutationResult>(`/ads/${encodeURIComponent(slot.slot)}`, "PUT", {
    ...slot,
    id: slot.slot,
    slot: slot.slot,
    partnerName: slot.partnerName ?? "",
    mediaUrl: slot.mediaUrl ?? "",
    mediaType: slot.mediaType ?? "image",
    altText: slot.altText ?? "",
    targetUrl: slot.targetUrl ?? "",
    imageUrl: slot.mediaUrl ?? "",
    linkUrl: slot.targetUrl ?? "",
  });
}

export async function getAnalyticsSummary(range = "7d") {
  if (!hasAdminSecret()) {
    return undefined;
  }

  try {
    return await fetchWorker<AnalyticsSummaryResponse>(`/analytics/summary?range=${encodeURIComponent(range)}`, true);
  } catch {
    return undefined;
  }
}

export async function getRealtimeAnalytics() {
  if (!hasAdminSecret()) {
    return undefined;
  }

  try {
    return await fetchWorker<RealtimeAnalyticsResponse>("/analytics/realtime", true);
  } catch {
    return undefined;
  }
}

export async function uploadAdminAdMedia(slot: AdSlotName, file: Blob) {
  if (!hasAdminSecret()) {
    return { ok: false, error: "ADMIN_SECRET absent sur le serveur." };
  }

  const response = await fetch(`${getApiBaseUrl()}/ads/${encodeURIComponent(slot)}/media`, {
    method: "POST",
    headers: {
      accept: "application/json",
      authorization: `Bearer ${getAdminSecret()}`,
      "content-type": file.type,
    },
    body: await file.arrayBuffer(),
    cache: "no-store",
  });
  const payload = await safeJson<{ ok?: boolean; url?: string; error?: string }>(response);

  if (!response.ok || !payload?.url) {
    return { ok: false, error: payload?.error ?? `Le worker a retourne ${response.status}.` };
  }

  return { ok: true, url: payload.url };
}

export async function forwardAnalyticsEvent(body: Record<string, unknown>) {
  // L'endpoint d'audience du Worker est public : l'envoi ne doit jamais
  // dépendre de la présence d'ADMIN_SECRET sur le serveur web.
  try {
    const headers: Record<string, string> = { accept: "application/json", "content-type": "application/json" };
    if (hasAdminSecret()) headers.authorization = `Bearer ${getAdminSecret()}`;
    const response = await fetch(`${getApiBaseUrl()}/analytics/event`, { method: "POST", headers, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(5000) });
    return (await response.json().catch(() => ({ ok: response.ok }))) as { ok?: boolean; error?: string };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Worker injoignable" };
  }
}

export async function forwardAdClick(body: Record<string, unknown>) {
  if (!hasAdminSecret()) {
    return new Response(JSON.stringify({ ok: false, error: "ADMIN_SECRET absent sur le serveur." }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  return fetch(`${getApiBaseUrl()}/ads/click`, {
    method: "POST",
    headers: {
      accept: "application/json",
      authorization: `Bearer ${getAdminSecret()}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
}

async function fetchWorker<T>(path: string, useAdminSecret = true) {
  const headers: Record<string, string> = {
    accept: "application/json",
  };

  if (useAdminSecret) {
    const token = getAdminSecret();
    if (token) {
      headers.authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Worker returned ${response.status}`);
  }

  return (await response.json()) as T;
}

async function mutateWorker<T extends { ok?: boolean; changed?: number }>(path: string, method: "POST" | "PUT", body: Record<string, unknown>) {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    headers: {
      accept: "application/json",
      authorization: `Bearer ${getAdminSecret()}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const payload = (await safeJson<T & { error?: string }>(response)) ?? undefined;

  if (!response.ok || payload?.ok === false) {
    return {
      ok: false,
      error: payload?.error ?? `Le worker a retourne ${response.status}.`,
    };
  }

  return payload ?? { ok: true };
}

async function safeJson<T>(response: Response) {
  try {
    return (await response.json()) as T;
  } catch {
    return undefined;
  }
}
