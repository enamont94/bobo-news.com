const fs = require('fs');

// Update analytics-client.ts
let a = fs.readFileSync('apps/web/src/lib/analytics-client.ts', 'utf8');
a = a.replace(
  'import { readConsentPreferences, readTrackingCookies } from "@/lib/consent";',
  'import { readConsentPreferences, readTrackingCookies, getConsentRecord } from "@/lib/consent";'
);

a = a.replace(
  'const consent = readConsentPreferences();',
  'const consent = readConsentPreferences();\n  const consentRecord = getConsentRecord();'
);

a = a.replace(
  'consentAds: consent.adsMeasurement,',
  'consentAds: consent.adsMeasurement,\n    consentVersion: consentRecord?.version,'
);

fs.writeFileSync('apps/web/src/lib/analytics-client.ts', a);

// Update cookie-banner.tsx
let b = fs.readFileSync('apps/web/src/components/consent/cookie-banner.tsx', 'utf8');
b = b.replace(
  'import { hasStoredConsentChoice, readConsentPreferences, writeConsentPreferences } from "@/lib/consent";',
  'import { hasStoredConsentChoice, readConsentPreferences, writeConsentPreferences } from "@/lib/consent";\nimport { sendAnalyticsEvent } from "@/lib/analytics-client";'
);

b = b.replace(
  'setHasChoice(true);\r\n    setIsPanelOpen(false);',
  'setHasChoice(true);\n    setIsPanelOpen(false);\n    sendAnalyticsEvent({ eventType: "consent" });'
);
b = b.replace(
  'setHasChoice(true);\n    setIsPanelOpen(false);',
  'setHasChoice(true);\n    setIsPanelOpen(false);\n    sendAnalyticsEvent({ eventType: "consent" });'
);

fs.writeFileSync('apps/web/src/components/consent/cookie-banner.tsx', b);
