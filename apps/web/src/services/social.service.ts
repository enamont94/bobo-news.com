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
  const fallback = sanitizeSocialAccounts([
    ...getSocialAccounts(),
    { platform: "instagram", url: "https://www.instagram.com/bobonewscom/" },
    { platform: "x", url: "https://x.com/Bobo_Newss" },
  ]);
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

export type AdminSocialAccount = {
  platform: SocialAccount["platform"];
  label: string;
  url: string | null;
  enabled: boolean;
  example: string;
  updatedAt: string | null;
};

export async function getAdminSocialAccounts(): Promise<{ accounts: AdminSocialAccount[]; error?: string }> {
  const result = await callWorkerAdmin<{ accounts?: AdminSocialAccount[] }>("/admin/social");
  return { accounts: result.data.accounts ?? [], error: result.ok ? undefined : result.data.error ?? "Chargement impossible." };
}
