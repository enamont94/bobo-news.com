"use client";

import { useEffect, useRef } from "react";
import { sendAnalyticsEvent } from "@/lib/analytics-client";

/**
 * Compte une impression quand la création est réellement vue (au moins 50 %
 * visible), une seule fois par page.
 */
export function PartnerImpression({ slotId, articleSlug }: { slotId: string; articleSlug?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const target = ref.current?.parentElement;
    if (!target) return;
    let sent = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (sent || !entries.some((entry) => entry.isIntersecting)) return;
        sent = true;
        observer.disconnect();
        void sendAnalyticsEvent({ eventType: "impression", slotId, pagePath: window.location.pathname, articleSlug });
      },
      { threshold: 0.5 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [slotId, articleSlug]);

  return <span ref={ref} hidden />;
}
