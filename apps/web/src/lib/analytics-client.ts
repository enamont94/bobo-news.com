import type { AnalyticsBrowser, AnalyticsDeviceType, AnalyticsEventPayload, ConsentPreferences } from "@/lib/types";
import { readConsentPreferences, readTrackingCookies, getConsentRecord, touchTrackingCookies } from "@/lib/consent";

export type AnalyticsClientInput = {
  eventType: AnalyticsEventPayload["eventType"];
  pagePath?: string;
  articleSlug?: string;
  category?: string;
  slotId?: AnalyticsEventPayload["slotId"];
  targetUrl?: string;
  network?: string;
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

  // Strategie cookies (conforme CNIL) :
  //  - mesure d'audience anonyme TOUJOURS active, sans cookie ni stockage sur
  //    l'appareil : le serveur derive un identifiant ephemere (hache, renouvele
  //    chaque jour) pour compter les visiteurs presents, puis l'oublie ;
  //  - cookies d'audience (visiteur/session, 13 mois max) uniquement apres
  //    consentement « mesure d'audience » ;
  //  - impressions et clics publicitaires comptes de facon agregee, avec
  //    identifiants seulement apres consentement « mesure publicitaire ».
  const identified = input.eventType === "impression" || input.eventType === "click" ? consent.adsMeasurement : consent.analytics;
  if (identified) touchTrackingCookies();
  const trackingCookies = identified ? readTrackingCookies() : { visitorId: null, sessionId: null };
  const trackingContext = getClientTrackingContext();

  const payload: AnalyticsEventPayload = {
    eventType: input.eventType,
    pagePath: input.pagePath,
    articleSlug: input.articleSlug,
    category: input.category,
    slotId: input.slotId,
    targetUrl: input.targetUrl,
    network: input.network,
    referrer: trackingContext.referrer,
    utmSource: trackingContext.utmSource,
    utmMedium: trackingContext.utmMedium,
    utmCampaign: trackingContext.utmCampaign,
    consentAnalytics: consent.analytics,
    consentAds: consent.adsMeasurement,
    consentVersion: consentRecord?.version,
    visitorId: trackingCookies.visitorId,
    sessionId: trackingCookies.sessionId,
    deviceType: trackingContext.deviceType,
    browser: trackingContext.browser,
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
