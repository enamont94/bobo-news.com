const fs = require('fs');
let c = fs.readFileSync('apps/web/src/lib/consent.ts', 'utf8');

c = c.replace(
  'import type { ConsentPreferences } from "@/lib/types";',
  'import type { ConsentPreferences, ConsentRecord } from "@/lib/types";'
);

c = c.replace(
  'export const CONSENT_STORAGE_KEY = "bobo-news-consent-v1";',
  'export const CONSENT_VERSION = "1.0.0";\nexport const CONSENT_STORAGE_KEY = "bobo-news-consent-v1";'
);

c = c.replace(
  'const parsed = JSON.parse(rawValue) as Partial<ConsentPreferences> | undefined;\r\n\r\n    return {\r\n      analytics: Boolean(parsed?.analytics),\r\n      adsMeasurement: Boolean(parsed?.adsMeasurement),\r\n    };',
  'const parsed = JSON.parse(rawValue) as any;\r\n    const prefs = parsed?.version ? parsed.preferences : parsed;\r\n\r\n    return {\r\n      analytics: Boolean(prefs?.analytics),\r\n      adsMeasurement: Boolean(prefs?.adsMeasurement),\r\n    };'
);

// Try without \r\n just in case, using regex
c = c.replace(
  /const parsed = JSON\.parse\(rawValue\) as Partial<ConsentPreferences> \| undefined;[\s\S]*?adsMeasurement: Boolean\(parsed\?\.adsMeasurement\),\s*};/,
  'const parsed = JSON.parse(rawValue) as any;\n    const prefs = parsed?.version ? parsed.preferences : parsed;\n\n    return {\n      analytics: Boolean(prefs?.analytics),\n      adsMeasurement: Boolean(prefs?.adsMeasurement),\n    };'
);

c = c.replace(
  'export function writeConsentPreferences(preferences: ConsentPreferences) {',
  'export function getConsentRecord(): ConsentRecord | null {\n  if (typeof window === "undefined") return null;\n  try {\n    const rawValue = window.localStorage.getItem(CONSENT_STORAGE_KEY);\n    if (!rawValue) return null;\n    const parsed = JSON.parse(rawValue);\n    if (parsed.version && parsed.timestamp && parsed.preferences) {\n      return parsed as ConsentRecord;\n    }\n    return {\n      version: "legacy",\n      timestamp: new Date().toISOString(),\n      preferences: {\n        analytics: Boolean(parsed?.analytics),\n        adsMeasurement: Boolean(parsed?.adsMeasurement),\n      },\n    };\n  } catch {\n    return null;\n  }\n}\n\nexport function writeConsentPreferences(preferences: ConsentPreferences) {'
);

c = c.replace(
  'window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(preferences));',
  'const record: ConsentRecord = {\n    version: CONSENT_VERSION,\n    timestamp: new Date().toISOString(),\n    preferences\n  };\n  window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));'
);

fs.writeFileSync('apps/web/src/lib/consent.ts', c);
