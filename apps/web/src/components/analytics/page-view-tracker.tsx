"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { OFFICIAL_CATEGORY_SLUGS } from "@/config/categories";
import { sendAnalyticsEvent } from "@/lib/analytics-client";

const HEARTBEAT_INTERVAL_MS = 60_000;

/**
 * Suivi d'audience global du site public : une page vue à chaque navigation
 * (y compris côté client) et un battement par minute tant que l'onglet est
 * visible, pour alimenter la vue « en direct » de /admin/traffic.
 * Rien n'est envoyé sans consentement « mesure d'audience » (voir analytics-client).
 */
export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) {
      return;
    }

    const context = describePath(pathname);
    void sendAnalyticsEvent({ eventType: "page_view", ...context });

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void sendAnalyticsEvent({ eventType: "heartbeat", ...context });
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [pathname]);

  return null;
}

function describePath(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  const articleSlug = segments[0] === "articles" && segments[1] ? decodeURIComponent(segments[1]) : undefined;
  const categorySlug = segments.length === 1 && (OFFICIAL_CATEGORY_SLUGS as readonly string[]).includes(segments[0] ?? "") ? segments[0] : undefined;

  return { pagePath: pathname, articleSlug, category: categorySlug };
}
