"use client";

import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import type { AdSlotConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

const placementLabels: Record<AdSlotConfig["slot"], string> = {
  homepage_top: "Homepage haut",
  homepage_middle: "Homepage milieu",
  homepage_sidebar: "Homepage colonne",
  category_sidebar: "Categorie colonne",
  article_top: "Article haut",
  article_middle: "Article milieu",
  article_bottom: "Article bas",
  homepage_after_hero: "Homepage sous la une",
  homepage_sidebar_2: "Homepage grand angle 300x600",
  homepage_in_feed: "Homepage entre rubriques",
  homepage_bottom: "Homepage bas",
  category_top: "Categorie haut",
  category_in_feed: "Categorie dans le fil",
  category_sidebar_2: "Categorie grand angle 300x600",
  article_middle_2: "Article milieu (2)",
  article_before_related: "Article avant liés",
  actualites_top: "Actualités haut",
  actualites_in_feed: "Actualités dans le fil",
};

const locationLabels: Record<AdSlotConfig["location"], string> = {
  homepage: "Homepage",
  category: "Categorie",
  article: "Article",
  actualites: "Actualites",
};

type FeedbackState =
  | { tone: "success"; message: string }
  | { tone: "error"; message: string }
  | null;

export function AdSlotsTable({ slots }: { slots: AdSlotConfig[] }) {
  const [items, setItems] = useState(slots);
  const [selectedSlot, setSelectedSlot] = useState<AdSlotConfig | null>(null);
  const [draft, setDraft] = useState<AdSlotConfig | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [uploadLabel, setUploadLabel] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const activeCount = useMemo(() => items.filter((slot) => slot.active).length, [items]);

  useEffect(() => {
    if (!selectedSlot) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeEditor();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedSlot]);

  function openEditor(slot: AdSlotConfig) {
    setSelectedSlot(slot);
    setDraft({
      ...slot,
      id: slot.slot,
      status: slot.active ? "active" : "inactive",
      targetUrl: slot.targetUrl ?? slot.linkUrl,
      mediaUrl: slot.mediaUrl ?? slot.imageUrl,
    });
    setFeedback(null);
    setEditorError(null);
    setUploadLabel(null);
  }

  function closeEditor() {
    setSelectedSlot(null);
    setDraft(null);
    setEditorError(null);
    setUploadLabel(null);
  }

  function handleDraftChange(field: keyof AdSlotConfig) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      if (!draft) {
        return;
      }

      const value = field === "active" ? event.target.value === "true" : event.target.value;
      setDraft({
        ...draft,
        [field]: value,
        ...(field === "active" ? { status: value ? "active" : "inactive" } : {}),
      });
    };
  }

  async function handleMediaUpload(event: ChangeEvent<HTMLInputElement>) {
    if (!draft) {
      return;
    }

    const input = event.target;
    const file = input.files?.[0];
    input.value = "";

    if (!file) {
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setEditorError("Formats acceptes : JPG, PNG, WEBP ou GIF.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setEditorError("L'image ne doit pas depasser 2 Mo.");
      return;
    }

    setUploadLabel(`Envoi de ${file.name}...`);
    setEditorError(null);

    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`/api/admin/ads/${encodeURIComponent(draft.slot)}/media`, { method: "POST", body: form });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };

      if (!response.ok || !payload.url) {
        throw new Error(payload.error ?? `Erreur ${response.status}`);
      }

      setDraft((current) =>
        current
          ? {
              ...current,
              mediaUrl: payload.url,
              imageUrl: payload.url,
              mediaType: file.type === "image/gif" ? "gif" : "image",
              altText: current.altText?.trim() || current.label.trim() || "Publicite partenaire",
            }
          : current,
      );
      setUploadLabel(file.name);
    } catch (error) {
      setUploadLabel(null);
      setEditorError(`Envoi impossible : ${error instanceof Error ? error.message : "erreur inconnue"}.`);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!draft) {
      return;
    }

    const nextSlot: AdSlotConfig = {
      ...draft,
      id: draft.slot,
      label: draft.label.trim(),
      placeholder: draft.placeholder.trim(),
      partnerName: draft.partnerName?.trim() || undefined,
      targetUrl: (draft.targetUrl ?? draft.linkUrl)?.trim() || undefined,
      linkUrl: (draft.targetUrl ?? draft.linkUrl)?.trim() || undefined,
      mediaUrl: (draft.mediaUrl ?? draft.imageUrl)?.trim() || undefined,
      imageUrl: (draft.mediaUrl ?? draft.imageUrl)?.trim() || undefined,
      altText: draft.altText?.trim() || undefined,
      status: draft.active ? "active" : "inactive",
    };

    const validationError = validateDraft(nextSlot);

    if (validationError) {
      setEditorError(validationError);
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(`/api/admin/ads/${encodeURIComponent(nextSlot.slot)}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(nextSlot),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };

      if (!response.ok || payload.ok === false) {
        setEditorError(payload.error ?? `Enregistrement impossible (erreur ${response.status}).`);
        return;
      }
    } catch {
      setEditorError("Enregistrement impossible : serveur injoignable.");
      return;
    } finally {
      setIsSaving(false);
    }

    setItems(items.map((slot) => (slot.slot === nextSlot.slot ? nextSlot : slot)));
    setFeedback({
      tone: "success",
      message: nextSlot.active
        ? "Emplacement enregistre et diffuse sur le site public."
        : "Emplacement enregistre. Inactif : le site affiche l'encart « Annoncez ici » a la place.",
    });
    closeEditor();
  }

  return (
    <div className="space-y-6">
      <section className="border border-neutral-200 bg-white p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-neutral-950">Configuration des emplacements</h2>
            <p className="max-w-3xl text-sm leading-6 text-neutral-600">
              Les modifications sont enregistrees cote serveur (Worker) et diffusees immediatement sur le site public.
              Un emplacement inactif affiche un encart « Annoncez sur Bobo News » renvoyant vers la page /publicite.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm sm:w-fit">
            <StatPill label="Emplacements" value={String(items.length)} />
            <StatPill label="Actifs" value={String(activeCount)} />
          </div>
        </div>
        {feedback ? (
          <p
            aria-live="polite"
            className={cn(
              "mt-4 border px-4 py-3 text-sm",
              feedback.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-900",
            )}
          >
            {feedback.message}
          </p>
        ) : null}
      </section>

      {items.length === 0 ? (
        <section className="border border-neutral-200 bg-white p-6 text-sm text-neutral-600">
          Aucun emplacement publicitaire n&apos;est configure pour le moment.
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((slot) => (
          <article key={slot.slot} className="border border-neutral-200 bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="font-semibold text-neutral-950">{slot.slot}</h2>
                <p className="mt-1 text-sm text-neutral-600">{placementLabels[slot.slot]}</p>
              </div>
              <span
                className={cn(
                  "w-fit border px-2 py-1 text-xs font-semibold",
                  slot.active
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-neutral-300 bg-neutral-100 text-neutral-600",
                )}
              >
                {slot.active ? "Actif" : "Inactif"}
              </span>
            </div>

            <dl className="mt-4 grid gap-3 text-sm text-neutral-600 sm:grid-cols-2">
              <MetaBlock label="Emplacement" value={locationLabels[slot.location]} />
              <MetaBlock label="Format" value={slot.format} />
              <MetaBlock label="Dimensions" value={`${slot.width} x ${slot.height} px`} />
              <MetaBlock label="Label" value={slot.label} />
              <MetaBlock label="Partenaire" value={slot.partnerName ?? "Aucun"} />
              <MetaBlock label="URL" value={slot.targetUrl ?? slot.linkUrl ?? "Aucune"} />
            </dl>

            <div className="mt-4 overflow-hidden border border-dashed border-neutral-300 bg-neutral-50">
              {slot.mediaUrl ? (
                <div className="relative w-full" style={{ aspectRatio: slot.aspectRatio.replace(" / ", "/") }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={slot.mediaUrl} alt={slot.altText ?? slot.label} className="absolute inset-0 h-full w-full object-contain" />
                </div>
              ) : (
                <div className="flex min-h-24 items-center justify-center px-4 text-center text-sm text-neutral-500">
                  {slot.active ? [slot.partnerName, slot.label].filter(Boolean).join(" - ") || slot.label : slot.placeholder}
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-4">
              <p className="text-sm text-neutral-600">{slot.active ? "Diffuse en production" : "Encart « Annoncez ici » affiche"}</p>
              <button
                type="button"
                className="touch-target border border-neutral-300 px-3 py-2 text-sm font-semibold text-neutral-700"
                onClick={() => openEditor(slot)}
              >
                Modifier
              </button>
            </div>
          </article>
        ))}
      </div>

      {selectedSlot && draft ? (
        <AdSlotEditorModal
          draft={draft}
          error={editorError}
          uploadLabel={uploadLabel}
          isSaving={isSaving}
          onChange={handleDraftChange}
          onUpload={handleMediaUpload}
          onClose={closeEditor}
          onSave={handleSave}
        />
      ) : null}
    </div>
  );
}

function AdSlotEditorModal({
  draft,
  error,
  uploadLabel,
  isSaving,
  onChange,
  onUpload,
  onClose,
  onSave,
}: {
  draft: AdSlotConfig;
  error: string | null;
  uploadLabel: string | null;
  isSaving: boolean;
  onChange: (field: keyof AdSlotConfig) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void | Promise<void>;
  onClose: () => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  const previewText = draft.active
    ? [draft.partnerName?.trim(), draft.label.trim()].filter(Boolean).join(" - ") || draft.label.trim()
    : draft.placeholder.trim();

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-neutral-950/35 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ad-slot-editor-title"
        className="mx-auto my-6 flex max-h-[calc(100vh-48px)] w-full max-w-3xl flex-col overflow-hidden border border-neutral-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">Edition</p>
            <h3 id="ad-slot-editor-title" className="mt-1 text-lg font-semibold text-neutral-950">
              {draft.slot}
            </h3>
            <p className="mt-2 text-sm leading-6 text-neutral-600">
              {placementLabels[draft.slot]} - {locationLabels[draft.location]} - {draft.format}
            </p>
          </div>
          <button type="button" className="touch-target shrink-0 border border-neutral-300 px-3 py-2 text-sm font-semibold text-neutral-700" onClick={onClose}>
            Annuler
          </button>
        </div>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={onSave}>
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
            {error ? <p className="border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</p> : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ID emplacement">
                <input value={draft.slot} readOnly className={readOnlyInputClassName} />
              </Field>
              <Field label="Emplacement">
                <input value={locationLabels[draft.location]} readOnly className={readOnlyInputClassName} />
              </Field>
              <Field label="Label">
                <input value={draft.label} onChange={onChange("label")} className={inputClassName} />
              </Field>
              <Field label="Statut">
                <select value={draft.active ? "true" : "false"} onChange={onChange("active")} className={inputClassName}>
                  <option value="false">Inactif</option>
                  <option value="true">Actif</option>
                </select>
              </Field>
              <Field label="Placeholder">
                <textarea value={draft.placeholder} onChange={onChange("placeholder")} rows={3} className={textareaClassName} />
              </Field>
              <Field label="Nom partenaire">
                <input value={draft.partnerName ?? ""} onChange={onChange("partnerName")} className={inputClassName} />
              </Field>
              <Field label="URL partenaire">
                <input value={draft.targetUrl ?? draft.linkUrl ?? ""} onChange={onChange("targetUrl")} className={inputClassName} placeholder="https://exemple.com" />
              </Field>
              <Field label="Format">
                <input value={draft.format} readOnly className={readOnlyInputClassName} />
              </Field>
              <Field label="Dimensions attendues">
                <input value={`${draft.width} x ${draft.height} px`} readOnly className={readOnlyInputClassName} />
              </Field>
              <Field label="Alt text image">
                <input value={draft.altText ?? ""} onChange={onChange("altText")} className={inputClassName} placeholder="Description courte de la publicite" />
              </Field>
            </div>

            <section className="space-y-3 border border-neutral-200 bg-white p-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-neutral-950">Image ou GIF publicitaire</p>
                <p className="text-sm leading-6 text-neutral-600">
                  Le fichier est envoye sur le stockage media (R2). Vous pouvez aussi coller une URL https://... Formats : JPG, PNG, WEBP, GIF. Poids conseille : moins de 500 Ko, maximum 2 Mo.
                </p>
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={onUpload}
                className="block w-full text-sm text-neutral-700 file:mr-4 file:border-0 file:bg-neutral-950 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
              />
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <Field label="URL image">
                  <input value={draft.mediaUrl ?? ""} onChange={onChange("mediaUrl")} className={inputClassName} placeholder="/ads/banner.webp ou https://…" />
                </Field>
                <p className="text-sm text-neutral-600">{uploadLabel ? `Fichier : ${uploadLabel}` : "Aucun fichier selectionne."}</p>
              </div>
            </section>

            <section className="border border-neutral-200 bg-neutral-50 p-4">
              <p className="text-sm font-semibold text-neutral-950">Apercu</p>
              <div className="mt-3 overflow-hidden border border-dashed border-neutral-300 bg-white">
                {draft.mediaUrl ? (
                  <div className="relative w-full bg-neutral-100" style={{ aspectRatio: draft.aspectRatio.replace(" / ", "/") }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={draft.mediaUrl} alt={draft.altText ?? draft.label} className="absolute inset-0 h-full w-full object-contain" />
                  </div>
                ) : (
                  <div className="flex min-h-24 items-center justify-center px-4 py-8 text-center text-sm text-neutral-600">{previewText}</div>
                )}
              </div>
              <p className="mt-2 text-xs text-neutral-500">
                Dimensions recommandees : {draft.width} x {draft.height} px.
              </p>
            </section>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-3 border-t border-neutral-200 bg-white px-4 py-4 sm:px-5">
            <button type="button" className="touch-target border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" disabled={isSaving} className="touch-target border border-neutral-950 bg-neutral-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {isSaving ? "Enregistrement..." : "Enregistrer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function validateDraft(draft: AdSlotConfig) {
  if (!draft.label.trim() || !draft.placeholder.trim()) {
    return "Le label et le placeholder sont obligatoires.";
  }

  if (draft.active) {
    if (!draft.targetUrl?.trim()) {
      return "URL partenaire obligatoire pour une publicite active.";
    }

    if (!draft.mediaUrl?.trim()) {
      return "URL image obligatoire pour une publicite active.";
    }

    if (!draft.altText?.trim()) {
      return "Alt text image obligatoire pour une publicite active.";
    }
  }

  if (draft.targetUrl && !isSafeHttpsUrl(draft.targetUrl)) {
    return "Utilisez une URL securisee en https:// pour une publicite active.";
  }

  if (draft.mediaUrl && !isValidMediaUrl(draft.mediaUrl)) {
    return "URL image invalide. Utilisez /ads/nom-image.webp ou une URL https:// en JPG, PNG, WEBP ou GIF.";
  }

  return null;
}

function isSafeHttpsUrl(value: string) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function isValidMediaUrl(value: string) {
  const trimmed = value.trim();

  if (/^(javascript|data):/i.test(trimmed) || !/\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(trimmed)) {
    return false;
  }

  if (trimmed.startsWith("/ads/")) {
    return true;
  }

  try {
    return new URL(trimmed).protocol === "https:";
  } catch {
    return false;
  }
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-2 text-sm font-medium text-neutral-800">
      <span>{label}</span>
      {children}
    </label>
  );
}

function MetaBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">{label}</dt>
      <dd className="mt-1 break-words text-sm text-neutral-700">{value}</dd>
    </div>
  );
}

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-neutral-200 bg-neutral-50 px-3 py-3">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-neutral-950">{value}</p>
    </div>
  );
}

const inputClassName = "w-full border border-neutral-300 px-3 py-2 text-sm text-neutral-950 outline-none focus:border-neutral-950";
const textareaClassName = "w-full resize-y border border-neutral-300 px-3 py-2 text-sm text-neutral-950 outline-none focus:border-neutral-950";
const readOnlyInputClassName = "w-full border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-600";
