import "server-only";

import { callWorkerAdmin } from "@/lib/worker-admin";

export type CoverageStatus = "ok" | "late" | "under" | "over" | "no_news" | "inactive";

export type AdminCategory = {
  id: string;
  slug: string;
  label: string;
  description: string;
  icon: string;
  color: string;
  order: number;
  active: boolean;
  dailyTarget: number;
  hashtags: string[];
  aliases: string[];
  subcategories: Array<{ id: string; label: string }>;
  subcategoriesDetail: Array<{ id: string; label: string; keywords: string[] }>;
  keywords: string[];
  extraKeywords: string[];
  stats: {
    published: number;
    drafts: number;
    publishedToday: number;
    scheduled: number;
    blocked: number;
    review: number;
    lastPublishedAt: string | null;
    published7d: number;
    candidates: number;
    share: number;
  };
  coverage: { status: CoverageStatus; expectedNow: number; priority: number } | null;
};

export type CategoriesDashboard = {
  ok: boolean;
  error?: string;
  version?: number;
  computedAt?: string | null;
  categories: AdminCategory[];
  priorities: string[];
  redundant: Array<{ category: string; titles: string[] }>;
};

export type ReviewItem = {
  id: number;
  title: string;
  category: string;
  subcategory: string | null;
  category_confidence: number | null;
  category_reason: string | null;
  status: string;
  created_at: string;
};

export async function getCategoriesDashboard(refresh = false): Promise<CategoriesDashboard> {
  const result = await callWorkerAdmin<CategoriesDashboard>(`/admin/categories${refresh ? "?refresh=1" : ""}`);
  if (!result.ok) return { ok: false, error: result.data.error ?? `Worker : HTTP ${result.status}`, categories: [], priorities: [], redundant: [] };
  return result.data;
}

export async function getCategoryReviewQueue(): Promise<ReviewItem[]> {
  const result = await callWorkerAdmin<{ items?: ReviewItem[] }>("/admin/categories/review");
  return result.ok ? result.data.items ?? [] : [];
}
