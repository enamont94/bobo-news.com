import type { AnalyticsBrowser, AnalyticsDeviceType, AnalyticsEventPayload, ConsentPreferences } from "@/lib/types";
import { readConsentPreferences, readTrackingCookies, getConsentRecord, touchTrackingCookies } from "@/lib/consent";

export type AnalyticsClientInput = {
  eventType: AnalyticsEventPayload["eventType"];
  pagePath?: string;
  articleSlug?: string;
  category?: string;
  slotId?: AnalyticsEventPayload["slotId"];
  targetUrl?: string;
};

export function getClientTrackingContext() {
  if (typeof window === "undefined") {
    return {
      referrer: undefined,
      utmSource: undefined,
      utmMedium: undefined,
      utmCampaign: undefined,
      deviceType: "unknown" as AnalyticsDeviceType,
      browser: "Other" as AnalyticsBrowser,
    };
  }

  const url = new URL(window.location.href);
  const userAgent = window.navigator.userAgent;

  return {
    referrer: document.referrer || undefined,
    utmSource: url.searchParams.get("utm_source") ?? undefined,
    utmMedium: url.searchParams.get("utm_medium") ?? undefined,
    utmCampaign: url.searchParams.get("utm_campaign") ?? undefined,
    deviceType: detectDeviceType(userAgent),
    browser: detectBrowser(userAgent),
  };
}

export async function sendAnalyticsEvent(input: AnalyticsClientInput) {
  if (typeof window === "undefined") {
    return;
  }

  const consent = readConsentPreferences();
  const consentRecord = getConsentRecord();

  if (input.eventType !== "consent") {
    if (!consent.analytics && !consent.adsMeasurement) {
      return;
    }
    if ((input.eventType === "page_view" || input.eventType === "heartbeat") && !consent.analytics) {
      return;
    }
    if ((input.eventType === "impression" || input.eventType === "click") && !consent.adsMeasurement) {
      return;
    }
  }

  touchTrackingCookies();
  const trackingCookies = readTrackingCookies();
  const trackingContext = getClientTrackingContext();
  const includeTracking = consent.analytics || consent.adsMeasurement;

  const payload: AnalyticsEventPayload = {
    eventType: input.eventType,
    pagePath: input.pagePath,
    articleSlug: input.articleSlug,
    category: input.category,
    slotId: input.slotId,
    targetUrl: input.targetUrl,
    referrer: includeTracking ? trackingContext.referrer : undefined,
    utmSource: includeTracking ? trackingContext.utmSource : undefined,
    utmMedium: includeTracking ? trackingContext.utmMedium : undefined,
    utmCampaign: includeTracking ? trackingContext.utmCampaign : undefined,
    consentAnalytics: consent.analytics,
    consentAds: consent.adsMeasurement,
    consentVersion: consentRecord?.version,
    visitorId: includeTracking ? trackingCookies.visitorId : null,
    sessionId: includeTracking ? trackingCookies.sessionId : null,
    deviceType: includeTracking ? trackingContext.deviceType : undefined,
    browser: includeTracking ? trackingContext.browser : undefined,
  };

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    await fetch("/api/analytics/event", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
      keepalive: true,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
  } catch {
    // Analytics failures must not break the user journey.
  }
}

function detectDeviceType(userAgent: string): AnalyticsDeviceType {
  const ua = userAgent.toLowerCase();

  if (ua.includes("ipad") || ua.includes("tablet")) {
    return "tablet";
  }

  if (ua.includes("mobi") || ua.includes("iphone") || ua.includes("android")) {
    return "mobile";
  }

  if (ua.trim()) {
    return "desktop";
  }

  return "unknown";
}

function detectBrowser(userAgent: string): AnalyticsBrowser {
  const ua = userAgent.toLowerCase();

  if (ua.includes("edg/")) {
    return "Edge";
  }

  if (ua.includes("opr/") || ua.includes("opera")) {
    return "Opera";
  }

  if (ua.includes("firefox/")) {
    return "Firefox";
  }

  if (ua.includes("safari/") && !ua.includes("chrome/")) {
    return "Safari";
  }

  if (ua.includes("chrome/")) {
    return "Chrome";
  }

  return "Other";
}

export function getConsentForAnalytics(): ConsentPreferences {
  return readConsentPreferences();
}
