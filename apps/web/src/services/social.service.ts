import "server-only";

import { cache } from "react";
import { getSocialAccounts, sanitizeSocialAccounts, type SocialAccount } from "@/lib/social";
import { callWorkerAdmin } from "@/lib/worker-admin";

/**
 * Comptes officiels gérés dans l'administration (/admin/reseaux) et stockés par
 * le Worker. Les pages publiques les relisent avec le cache « social-accounts »,
 * vidé à chaque modification. Si le Worker ne répond pas, les variables Vercel
 * NEXT_PUBLIC_*_URL servent de secours.
 */
export const SOCIAL_ACCOUNTS_TAG = "social-accounts";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

function apiBase() {
  return (process.env.BOBONEWS_API_URL ?? process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? process.env.VITE_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}

export const getLiveSocialAccounts = cache(async (): Promise<SocialAccount[]> => {
  const fallback = getSocialAccounts();
  try {
    const response = await fetch(`${apiBase()}/social/accounts`, { next: { revalidate: 300, tags: [SOCIAL_ACCOUNTS_TAG] }, signal: AbortSignal.timeout(4000) });
    if (!response.ok) return fallback;
    const payload = (await response.json()) as { accounts?: Array<{ platform?: unknown; url?: unknown }>; configured?: unknown[] };
    const configured = new Set((payload.configured ?? []).filter((value): value is string => typeof value === "string"));
    // Un réseau réglé dans l'administration l'emporte sur sa variable Vercel (y compris s'il y est masqué).
    const merged = [...(payload.accounts ?? []), ...fallback.filter((account) => !configured.has(account.platform))];
    return sanitizeSocialAccounts(merged);
  } catch {
    return fallback;
  }
});

export type RecentSocialPost = { url: string | null; text: string; publishedAt: string | null; likes?: number | null; comments?: number | null };

export type AdminSocialAccount = {
  platform: SocialAccount["platform"];
  label: string;
  url: string | null;
  enabled: boolean;
  autoPublish: boolean;
  autoPublishSince: string | null;
  profileName: string | null;
  followers: number | null;
  postsCount: number | null;
  recentPosts: RecentSocialPost[];
  statsError: string | null;
  statsUpdatedAt: string | null;
  setup: string;
  secrets: string[];
  missing: string[];
  canStats: boolean;
  canPublish: boolean;
  statsSupported: boolean;
  publishSupported: boolean;
  /** Publication confiée au Studio Bobo News. */
  studio: boolean;
};

export type AdminSocialPost = {
  id: string;
  slug: string;
  title: string;
  platform: SocialAccount["platform"];
  status: "pending" | "sent" | "failed";
  attempts: number;
  trigger: "auto" | "manual";
  url: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminSocialData = {
  accounts: AdminSocialAccount[];
  posts: AdminSocialPost[];
  articles: Array<{ slug: string; title: string; publishedAt: string | null }>;
};

export async function getAdminSocialData(): Promise<AdminSocialData & { error?: string }> {
  const result = await callWorkerAdmin<Partial<AdminSocialData>>("/admin/social");
  return {
    accounts: result.data.accounts ?? [],
    posts: result.data.posts ?? [],
    articles: result.data.articles ?? [],
    error: result.ok ? undefined : result.data.error ?? "Chargement impossible.",
  };
}
