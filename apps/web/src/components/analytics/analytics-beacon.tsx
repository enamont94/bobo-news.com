"use client";

import { useEffect, useRef } from "react";
import type { AnalyticsEventPayload } from "@/lib/types";
import { sendAnalyticsEvent } from "@/lib/analytics-client";

type AnalyticsBeaconProps = {
  eventType: AnalyticsEventPayload["eventType"];
  pagePath?: string;
  articleSlug?: string;
  category?: string;
  slotId?: AnalyticsEventPayload["slotId"];
  targetUrl?: string;
};

export function AnalyticsBeacon(props: AnalyticsBeaconProps) {
  const hasSent = useRef(false);

  useEffect(() => {
    if (hasSent.current) {
      return;
    }

    hasSent.current = true;
    void sendAnalyticsEvent(props);
  }, [props]);

  return null;
}
