"use client";

import type { FormEvent } from "react";
import { useId, useState } from "react";
import { writeConsentPreferences } from "@/lib/consent";
import type { ConsentPreferences } from "@/lib/types";

type CookiePreferencesFormProps = {
  title: string;
  description: string;
  submitLabel?: string;
  initialPreferences?: ConsentPreferences;
  onSave?: (preferences: ConsentPreferences) => void | Promise<void>;
  onCancel?: () => void;
  compact?: boolean;
};

const DEFAULT_PREFERENCES: ConsentPreferences = {
  analytics: false,
  adsMeasurement: false,
};

export function CookiePreferencesForm({
  title,
  description,
  submitLabel = "Enregistrer",
  initialPreferences,
  onSave,
  onCancel,
  compact = false,
}: CookiePreferencesFormProps) {
  const [preferences, setPreferences] = useState<ConsentPreferences>(initialPreferences ?? DEFAULT_PREFERENCES);
  const [feedback, setFeedback] = useState<string | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextPreferences = normalizePreferences(preferences);
    writeConsentPreferences(nextPreferences);

    await onSave?.(nextPreferences);
    setFeedback("Vos préférences ont été enregistrées.");
  };

  const handleAcceptAll = async () => {
    const nextPreferences = {
      analytics: true,
      adsMeasurement: true,
    };

    setPreferences(nextPreferences);
    writeConsentPreferences(nextPreferences);
    await onSave?.(nextPreferences);
    setFeedback("Tous les cookies optionnels sont autorisés.");
  };

  const handleRefuseAll = async () => {
    const nextPreferences = {
      analytics: false,
      adsMeasurement: false,
    };

    setPreferences(nextPreferences);
    writeConsentPreferences(nextPreferences);
    await onSave?.(nextPreferences);
    setFeedback("Les cookies optionnels sont refusés.");
  };

  return (
    <form className={compact ? "space-y-4" : "space-y-5"} onSubmit={handleSubmit}>
      <div aria-labelledby={titleId} aria-describedby={descriptionId} className="space-y-2">
        <h2 id={titleId} className="text-lg font-semibold text-neutral-950">
          {title}
        </h2>
        <p id={descriptionId} className="text-sm leading-6 text-neutral-600">
          {description}
        </p>
      </div>

      <div className="space-y-3">
        <ConsentToggle
          id="consent-analytics"
          label="Mesure d'audience"
          description="Nous utilisons des événements agrégés pour comprendre quelles pages sont consultées."
          checked={preferences.analytics}
          onChange={(checked) => setPreferences((current) => ({ ...current, analytics: checked }))}
        />
        <ConsentToggle
          id="consent-ads"
          label="Mesure des clics partenaires"
          description="Nous comptons les impressions et les clics des emplacements partenaires."
          checked={preferences.adsMeasurement}
          onChange={(checked) => setPreferences((current) => ({ ...current, adsMeasurement: checked }))}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleAcceptAll}
          className="touch-target border border-neutral-950 bg-neutral-950 px-4 py-2 text-sm font-semibold text-white"
        >
          Tout accepter
        </button>
        <button
          type="button"
          onClick={handleRefuseAll}
          className="touch-target border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-950"
        >
          Tout refuser
        </button>
        <button type="submit" className="touch-target border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-950">
          {submitLabel}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className="touch-target px-4 py-2 text-sm font-semibold text-neutral-600">
            Annuler
          </button>
        ) : null}
      </div>

      <p aria-live="polite" className="text-sm leading-6 text-emerald-800">
        {feedback}
      </p>
    </form>
  );
}

function ConsentToggle({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 border border-neutral-200 bg-white p-4">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-4 w-4 rounded border-neutral-300 text-neutral-950"
      />
      <span className="space-y-1">
        <span className="block text-sm font-semibold text-neutral-950">{label}</span>
        <span className="block text-sm leading-6 text-neutral-600">{description}</span>
      </span>
    </label>
  );
}

function normalizePreferences(preferences: ConsentPreferences): ConsentPreferences {
  return {
    analytics: Boolean(preferences.analytics),
    adsMeasurement: Boolean(preferences.adsMeasurement),
  };
}
