import type { ConsentPreferences, ConsentRecord } from "@/lib/types";

export const CONSENT_VERSION = "1.0.0";
export const CONSENT_STORAGE_KEY = "bobo-news-consent-v1";
export const VISITOR_COOKIE_NAME = "bobo_news_visitor_id";
export const SESSION_COOKIE_NAME = "bobo_news_session_id";
const SESSION_DURATION_MINUTES = 30;
const MAX_TRACKING_AGE_DAYS = 395;

const DEFAULT_CONSENT: ConsentPreferences = {
  analytics: false,
  adsMeasurement: false,
};

export function readConsentPreferences(): ConsentPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_CONSENT;
  }

  try {
    const rawValue = window.localStorage.getItem(CONSENT_STORAGE_KEY);

    if (!rawValue) {
      return DEFAULT_CONSENT;
    }

    const parsed = JSON.parse(rawValue) as (Partial<ConsentRecord> & Partial<ConsentPreferences>) | null;
    const prefs = parsed?.version ? parsed.preferences : parsed;

    return {
      analytics: Boolean(prefs?.analytics),
      adsMeasurement: Boolean(prefs?.adsMeasurement),
    };
  } catch {
    return DEFAULT_CONSENT;
  }
}

export function hasStoredConsentChoice() {
  if (typeof window === "undefined") {
    return false;
  }

  return Boolean(window.localStorage.getItem(CONSENT_STORAGE_KEY));
}

export function getConsentRecord(): ConsentRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const rawValue = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!rawValue) return null;
    const parsed = JSON.parse(rawValue);
    if (parsed.version && parsed.timestamp && parsed.preferences) {
      return parsed as ConsentRecord;
    }
    return {
      version: "legacy",
      timestamp: new Date().toISOString(),
      preferences: {
        analytics: Boolean(parsed?.analytics),
        adsMeasurement: Boolean(parsed?.adsMeasurement),
      },
    };
  } catch {
    return null;
  }
}

export function writeConsentPreferences(preferences: ConsentPreferences) {
  if (typeof window === "undefined") {
    return;
  }

  const record: ConsentRecord = {
    version: CONSENT_VERSION,
    timestamp: new Date().toISOString(),
    preferences
  };
  window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));

  if (preferences.analytics || preferences.adsMeasurement) {
    const visitorId = getOrCreateTrackingId(VISITOR_COOKIE_NAME);
    const sessionId = getOrCreateTrackingId(SESSION_COOKIE_NAME);

    writeCookie(VISITOR_COOKIE_NAME, visitorId, MAX_TRACKING_AGE_DAYS);
    writeCookie(SESSION_COOKIE_NAME, sessionId, SESSION_DURATION_MINUTES / 60 / 24);
  } else {
    deleteCookie(VISITOR_COOKIE_NAME);
    deleteCookie(SESSION_COOKIE_NAME);
  }
}

export function clearConsentPreferences() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(CONSENT_STORAGE_KEY);
  deleteCookie(VISITOR_COOKIE_NAME);
  deleteCookie(SESSION_COOKIE_NAME);
}

/**
 * Prolonge la session (fenêtre glissante de 30 min) et recrée les identifiants
 * si le navigateur les a supprimés. Sans cela, le cookie de session posé au
 * moment du consentement expirait au bout de 30 min et plus aucune session
 * n'était comptée ensuite.
 */
export function touchTrackingCookies() {
  if (typeof document === "undefined") {
    return;
  }

  const preferences = readConsentPreferences();
  if (!preferences.analytics && !preferences.adsMeasurement) {
    return;
  }

  writeCookie(VISITOR_COOKIE_NAME, getOrCreateTrackingId(VISITOR_COOKIE_NAME), MAX_TRACKING_AGE_DAYS);
  writeCookie(SESSION_COOKIE_NAME, getOrCreateTrackingId(SESSION_COOKIE_NAME), SESSION_DURATION_MINUTES / 60 / 24);
}

export function readTrackingCookies() {
  if (typeof document === "undefined") {
    return {
      visitorId: null,
      sessionId: null,
    };
  }

  return {
    visitorId: readCookie(VISITOR_COOKIE_NAME),
    sessionId: readCookie(SESSION_COOKIE_NAME),
  };
}

function getOrCreateTrackingId(name: string) {
  const existingId = readCookie(name);
  if (existingId) {
    return existingId;
  }

  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function writeCookie(name: string, value: string, days: number) {
  if (typeof document === "undefined") {
    return;
  }

  const maxAge = Math.max(1, Math.floor(days * 24 * 60 * 60));
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

function deleteCookie(name: string) {
  if (typeof document === "undefined") {
    return;
  }

  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

function readCookie(name: string) {
  if (typeof document === "undefined") {
    return null;
  }

  const cookies = document.cookie ? document.cookie.split("; ") : [];
  const match = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}
