import { photoCredit } from "@/lib/media-quality";
import { generateSlug } from "@/lib/article-utils";
import { MIN_PUBLIC_ARTICLE_LENGTH } from "@/lib/editorial-rules";
import type { ArticleImageKind, ArticleStatus } from "@/lib/types";

export type AdminArticlePayload = {
  title: string;
  slug: string;
  excerpt: string;
  chapo?: string;
  content: string;
  category: string;
  status: ArticleStatus;
  publishedAt?: string;
  scheduledAt?: string;
  score?: number;
  badge?: string;
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
  imageSource?: string;
  imageKind?: ArticleImageKind;
  sourceName?: string;
  sourceUrl?: string;
  sourceDisplay?: string;
};

type WorkerArticle = {
  id?: string | number;
  slug?: string;
};

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

export async function createAdminArticle(payload: AdminArticlePayload) {
  return callWorker("/articles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAdminArticle(id: string, payload: AdminArticlePayload) {
  return callWorker(`/articles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function publishAdminArticle(id: string) {
  return callWorker(`/articles/${encodeURIComponent(id)}/publish`, { method: "POST" });
}

export async function forcePublishAdminArticle(id: string, reason: string) {
  return callWorker(`/articles/${encodeURIComponent(id)}/force-publish`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export async function unpublishAdminArticle(id: string) {
  return callWorker(`/articles/${encodeURIComponent(id)}/unpublish`, { method: "POST" });
}

export async function archiveAdminArticle(id: string) {
  return callWorker(`/articles/${encodeURIComponent(id)}/archive`, { method: "POST" });
}

export async function getAdminArticlesFromWorker() {
  return callWorker<Array<Record<string, unknown>>>("/articles/admin", { method: "GET" });
}

export async function getAdminArticleFromWorker(id: string) {
  return callWorker<Record<string, unknown>>(`/articles/admin/${encodeURIComponent(id)}`, { method: "GET" });
}

export async function repairAdminArticle(id: string) {
  return callWorker<Record<string, unknown>>(`/admin/editorial/articles/${encodeURIComponent(id)}/repair`, {
    method: "POST",
    body: JSON.stringify({ dryRun: false, repairContent: true, repairImages: true, publishIfValid: false }),
  });
}

export async function recalculateAdminArticle(id: string) {
  return callWorker<Record<string, unknown>>(`/admin/editorial/articles/${encodeURIComponent(id)}/recalculate`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function buildArticlePayload(input: FormData) {
  const title = stringValue(input, "title");
  const slug = stringValue(input, "slug") || generateSlug(title);
  const excerpt = stringValue(input, "excerpt");
  const content = stringValue(input, "content");
  const category = stringValue(input, "category");
  const status = normalizeStatus(stringValue(input, "status"));
  const scheduledAt = stringValue(input, "scheduledAt");
  const publishedAt = stringValue(input, "publishedAt");
  if (publishedAt && (!Number.isFinite(Date.parse(publishedAt)) || (status === "published" && Date.parse(publishedAt) > Date.now()))) {
    throw new Error("Date de publication invalide ou future : utilisez la publication programmée.");
  }

  if (!title || !excerpt || !content || !category) {
    throw new Error("Champs requis manquants : title, excerpt, content, category.");
  }

  if (status === "published" && content.trim().length < MIN_PUBLIC_ARTICLE_LENGTH) {
    throw new Error(
      `Publication refusee : l'article doit contenir au moins ${MIN_PUBLIC_ARTICLE_LENGTH.toLocaleString("fr-FR")} caracteres (${content.trim().length} actuellement).`,
    );
  }
  if (status === "scheduled" && (!scheduledAt || !Number.isFinite(Date.parse(scheduledAt)) || Date.parse(scheduledAt) <= Date.now())) {
    throw new Error("Choisissez une date de programmation future.");
  }
  if (status === "published" || status === "scheduled") {
    if (!stringValue(input, "imageUrl") || !stringValue(input, "imageAlt")) {
      throw new Error("La publication exige une image principale et un texte alternatif.");
    }
    if (!stringValue(input, "sourceUrl")) {
      throw new Error("La publication exige une URL source vérifiable.");
    }
  }

  return {
    title,
    slug,
    excerpt,
    chapo: excerpt,
    content,
    category,
    status,
    publishedAt: stringValue(input, "publishedAt") || undefined,
    scheduledAt: scheduledAt || undefined,
    score: numberValue(input, "score"),
    badge: stringValue(input, "badge") || undefined,
    tags: csvValue(input, "tags"),
    seoTitle: stringValue(input, "seoTitle") || undefined,
    seoDescription: stringValue(input, "seoDescription") || undefined,
    imageUrl: stringValue(input, "imageUrl") || undefined,
    imageAlt: stringValue(input, "imageAlt") || undefined,
    imageCredit: photoCredit(stringValue(input, "imageCredit")),
    imageSource: stringValue(input, "imageSource") || undefined,
    imageKind: normalizeImageKind(stringValue(input, "imageKind")),
    sourceName: stringValue(input, "sourceName") || undefined,
    sourceUrl: stringValue(input, "sourceUrl") || undefined,
    sourceDisplay: stringValue(input, "sourceUrl") ? "discreet" : undefined,
  } satisfies AdminArticlePayload;
}

function normalizeStatus(value?: string): ArticleStatus {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "published" || normalized === "scheduled" || normalized === "archived") {
    return normalized;
  }
  return "draft";
}

function normalizeImageKind(value?: string) {
  const normalized = value?.trim().toLowerCase();
  if (
    normalized === "specific" ||
    normalized === "source" ||
    normalized === "stock" ||
    normalized === "generated" ||
    normalized === "fallback"
  ) {
    return normalized;
  }
  return undefined;
}

function stringValue(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function numberValue(formData: FormData, key: string) {
  const value = Number(stringValue(formData, key));
  return Number.isFinite(value) ? value : undefined;
}

function csvValue(formData: FormData, key: string) {
  const value = stringValue(formData, key);
  return value ? value.split(",").map((item) => item.trim()).filter(Boolean) : [];
}

async function callWorker<T = WorkerArticle>(path: string, init: RequestInit): Promise<T> {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    throw new Error("ADMIN_SECRET absent sur le serveur.");
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      Authorization: `Bearer ${secret}`,
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => undefined)) as T & { error?: string } | undefined;

  if (!response.ok) {
    throw new Error(payload?.error ?? `Worker error ${response.status}`);
  }

  return (payload ?? {}) as T;
}

function getApiBaseUrl() {
  return (process.env.BOBONEWS_API_URL ?? process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? process.env.VITE_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}

