"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { CookiePreferencesForm } from "./cookie-preferences-form";
import { hasStoredConsentChoice, readConsentPreferences, writeConsentPreferences } from "@/lib/consent";
import { sendAnalyticsEvent } from "@/lib/analytics-client";
import type { ConsentPreferences } from "@/lib/types";
import { cn } from "@/lib/utils";

const BANNER_TEXT =
  "Nous mesurons l'audience de façon anonyme, sans cookie. Avec votre accord, des cookies nous aident aussi à mieux comprendre vos visites et à mesurer nos publicités partenaires. Vous pouvez accepter, refuser ou personnaliser.";

export function CookieBanner() {
  const [ready, setReady] = useState(false);
  const [hasChoice, setHasChoice] = useState(() => hasStoredConsentChoice());
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [preferences, setPreferences] = useState<ConsentPreferences>(() => readConsentPreferences());
  const panelId = useId();
  const pathname = usePathname();

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setHasChoice(hasStoredConsentChoice());
      setPreferences(readConsentPreferences());
      setReady(true);
    }, 0);

    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    const handleOpenPreferences = () => setIsPanelOpen(true);
    document.addEventListener("bobo-open-cookie-preferences", handleOpenPreferences);
    return () => {
      document.removeEventListener("bobo-open-cookie-preferences", handleOpenPreferences);
    };
  }, []);

  useEffect(() => {
    if (!isPanelOpen) {
      return;
    }

    const originalOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsPanelOpen(false);
      }
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPanelOpen]);

  const handleSave = async (nextPreferences: ConsentPreferences) => {
    writeConsentPreferences(nextPreferences);
    setPreferences(nextPreferences);
    setHasChoice(true);
    setIsPanelOpen(false);
    sendAnalyticsEvent({ eventType: "consent" });
  };

  // Espaces de travail (administration, rédaction) : pas de bandeau qui masque l'écran.
  if (!ready || /^\/(admin|admin-login|redaction)(\/|$)/.test(pathname ?? "")) {
    return null;
  }

  return (
    <>
      {!hasChoice ? (
        <div className="cookie-banner fixed inset-x-0 bottom-0 z-50 px-3 pb-3 sm:px-4 sm:pb-4" aria-live="polite">
          <div className="mx-auto max-w-5xl border border-neutral-200 bg-white/98 p-4 shadow-2xl shadow-neutral-950/10 backdrop-blur sm:p-5">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
              <div className="space-y-2">
                <p className="text-sm font-semibold uppercase tracking-[0.08em] text-neutral-500">Cookies</p>
                <p className="text-sm leading-6 text-neutral-700">{BANNER_TEXT}</p>
                <Link href="/confidentialite" className="text-sm font-semibold text-neutral-950 underline underline-offset-4">
                  Politique de confidentialité
                </Link>
              </div>
              <div className="flex flex-wrap gap-3 lg:justify-end">
                <button
                  type="button"
                  onClick={() => handleSave({ analytics: true, adsMeasurement: true })}
                  className="touch-target border border-[#0b2f8a] bg-[#0b2f8a] px-4 py-2 text-sm font-semibold text-white"
                >
                  Tout accepter
                </button>
                <button
                  type="button"
                  onClick={() => handleSave({ analytics: false, adsMeasurement: false })}
                  className="touch-target border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-950"
                >
                  Tout refuser
                </button>
                <button
                  type="button"
                  onClick={() => setIsPanelOpen(true)}
                  className="touch-target border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-950"
                >
                  Personnaliser
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsPanelOpen(true)}
          className={cn(
            "fixed bottom-4 left-4 z-40 hidden rounded-full border border-neutral-200 bg-white px-4 py-2 text-sm font-semibold text-neutral-950 shadow-lg shadow-neutral-950/10 lg:block",
            "sm:bottom-5 sm:left-5",
          )}
          aria-label="Gérer mes préférences de cookies"
        >
          Cookies
        </button>
      )}

      {isPanelOpen ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-neutral-950/35 p-3 sm:items-center sm:p-6">
          <div
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-banner-title"
            className="w-full max-w-2xl border border-neutral-200 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">Préférences cookies</p>
                <h2 id="cookie-banner-title" className="mt-1 text-lg font-semibold text-neutral-950">
                  Gestion des cookies
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsPanelOpen(false)}
                className="touch-target border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-700"
              >
                Fermer
              </button>
            </div>
            <div className="px-5 py-5">
              <CookiePreferencesForm
                title="Choisissez vos préférences"
                description="Les cookies nécessaires restent actifs. La mesure d'audience et des clics partenaires ne sont activées qu'avec votre accord."
                submitLabel="Enregistrer mes choix"
                initialPreferences={preferences}
                onSave={handleSave}
                onCancel={() => setIsPanelOpen(false)}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
