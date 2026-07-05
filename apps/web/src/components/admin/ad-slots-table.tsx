"use client";

import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { AdSlotConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "bobo-news-admin-ad-slots-v1";

const placementLabels: Record<AdSlotConfig["slot"], string> = {
  homepage_top: "Homepage haut",
  homepage_middle: "Homepage milieu",
  homepage_sidebar: "Homepage colonne",
  category_sidebar: "Categorie colonne",
  article_top: "Article haut",
  article_middle: "Article milieu",
  article_bottom: "Article bas",
};

const locationLabels: Record<AdSlotConfig["location"], string> = {
  homepage: "Homepage",
  category: "Categorie",
  article: "Article",
};

type AdSlotsTableProps = {
  slots: AdSlotConfig[];
};

type FeedbackState =
  | { tone: "success"; message: string }
  | { tone: "error"; message: string }
  | null;

export function AdSlotsTable({ slots }: AdSlotsTableProps) {
  const [items, setItems] = useState(slots);
  const [editingSlot, setEditingSlot] = useState<AdSlotConfig | null>(null);
  const [draft, setDraft] = useState<AdSlotConfig | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [uploadLabel, setUploadLabel] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  const activeCount = useMemo(() => items.filter((slot) => slot.active).length, [items]);

  const handleEdit = (slot: AdSlotConfig) => {
    setEditingSlot(slot);
    setDraft({ ...slot });
    setFeedback(null);
    setEditorError(null);
    setUploadLabel(null);
  };

  function handleCancel() {
    setEditingSlot(null);
    setDraft(null);
    setEditorError(null);
    setUploadLabel(null);
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      try {
        const rawValue = window.localStorage.getItem(STORAGE_KEY);

        if (!rawValue) {
          setIsReady(true);
          return;
        }

        const storedValue = JSON.parse(rawValue) as Partial<AdSlotConfig>[] | undefined;

        if (!Array.isArray(storedValue)) {
          setIsReady(true);
          return;
        }

        const mergedSlots = slots.map((slot) => {
          const storedSlot = storedValue.find((candidate) => candidate.slot === slot.slot);
          return storedSlot ? { ...slot, ...storedSlot } : slot;
        });

        setItems(mergedSlots);
      } catch {
        setFeedback({
          tone: "error",
          message: "Impossible de relire la configuration locale. Les valeurs par defaut sont utilisees.",
        });
      } finally {
        setIsReady(true);
      }
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [slots]);

  useEffect(() => {
    if (!editingSlot) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleCancel();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [editingSlot]);

  const handleDraftChange =
    (field: keyof AdSlotConfig) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      if (!draft) {
        return;
      }

      const value = field === "active" ? event.target.value === "true" : event.target.value;
      setDraft({ ...draft, [field]: value });
    };

  const handleMediaUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!draft) {
      return;
    }

    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setEditorError("Veuillez importer une image valide.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setEditorError("L'image ne doit pas depasser 2 Mo.");
      event.target.value = "";
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setDraft({
        ...draft,
        mediaUrl: dataUrl,
        imageUrl: dataUrl,
        mediaType: "image",
        altText: draft.altText?.trim() || draft.label.trim() || "Publicite partenaire",
      });
      setEditorError(null);
      setUploadLabel(file.name);
    } catch {
      setEditorError("Impossible de lire le fichier selectionne.");
    } finally {
      event.target.value = "";
    }
  };

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!draft) {
      return;
    }

    const nextLabel = draft.label.trim();
    const nextPlaceholder = draft.placeholder.trim();
    const nextPartnerName = draft.partnerName?.trim() || undefined;
    const nextLinkUrl = draft.linkUrl?.trim() || undefined;
    const nextMediaUrl = draft.mediaUrl?.trim() || undefined;
    const nextAltText = draft.altText?.trim() || (nextMediaUrl ? nextLabel : undefined);

    if (!nextLabel || !nextPlaceholder) {
      setEditorError("Le label affiche et le placeholder sont obligatoires.");
      return;
    }

    if (nextLinkUrl) {
      try {
        new URL(nextLinkUrl);
      } catch {
        setEditorError("L'URL partenaire doit etre valide.");
        return;
      }
    }

    const nextSlot: AdSlotConfig = {
      ...draft,
      label: nextLabel,
      placeholder: nextPlaceholder,
      partnerName: nextPartnerName,
      linkUrl: nextLinkUrl,
      mediaUrl: nextMediaUrl,
      imageUrl: nextMediaUrl,
      mediaType: nextMediaUrl ? "image" : draft.mediaType,
      altText: nextAltText,
    };

    const nextItems = items.map((slot) => (slot.slot === nextSlot.slot ? nextSlot : slot));

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems));
    } catch {
      setEditorError("Impossible de sauvegarder dans ce navigateur.");
      return;
    }

    setItems(nextItems);
    setFeedback({
      tone: "success",
      message: "Modifications enregistrees localement dans ce navigateur.",
    });
    setEditorError(null);
    setEditingSlot(null);
    setDraft(null);
  };

  const previewText = draft
    ? draft.active
      ? [draft.partnerName?.trim(), draft.label.trim()].filter(Boolean).join(" - ") || draft.label.trim()
      : draft.placeholder.trim()
    : "";

  return (
    <div className="space-y-6">
      <section className="border border-neutral-200 bg-white p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-neutral-950">Configuration des emplacements</h2>
            <p className="max-w-3xl text-sm leading-6 text-neutral-600">
              Mode MVP local : les modifications sont sauvegardees dans ce navigateur uniquement. Le rendu public continue
              d&apos;utiliser la configuration versionnee du projet.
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

      {isReady && items.length === 0 ? (
        <section className="border border-neutral-200 bg-white p-6 text-sm text-neutral-600">
          Aucun emplacement publicitaire n&apos;est configure pour le moment.
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((slot) => (
          <article key={slot.slot} className="border border-neutral-200 bg-white p-5">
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
              <MetaBlock label="Texte affiche" value={slot.label} />
              <MetaBlock label="Placeholder" value={slot.placeholder} />
              <MetaBlock label="Partenaire" value={slot.partnerName ?? "Aucun"} />
              <MetaBlock label="URL" value={slot.linkUrl ?? "Aucune"} />
            </dl>

            <div className="mt-4 flex min-h-24 items-center justify-center border border-dashed border-neutral-300 bg-neutral-50 px-4 text-center text-sm text-neutral-500">
              {slot.active ? [slot.partnerName, slot.label].filter(Boolean).join(" - ") || slot.label : slot.placeholder}
            </div>

            <div className="mt-4 flex items-center justify-between gap-4">
              <p className="text-sm text-neutral-600">Edition locale persistante</p>
              <button
                type="button"
                className="border border-neutral-300 px-3 py-2 text-sm font-semibold text-neutral-700"
                onClick={() => handleEdit(slot)}
              >
                Modifier
              </button>
            </div>
          </article>
        ))}
      </div>

      {editingSlot && draft ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/35 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ad-slot-editor-title"
            className="w-full max-w-2xl border border-neutral-200 bg-white shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">Edition</p>
                <h3 id="ad-slot-editor-title" className="mt-1 text-lg font-semibold text-neutral-950">
                  {editingSlot.slot}
                </h3>
                <p className="mt-2 text-sm leading-6 text-neutral-600">
                  {placementLabels[editingSlot.slot]} · {locationLabels[editingSlot.location]} · {editingSlot.format}
                </p>
              </div>
              <button
                type="button"
                className="border border-neutral-300 px-3 py-2 text-sm font-semibold text-neutral-700"
                onClick={handleCancel}
              >
                Annuler
              </button>
            </div>

            <form className="space-y-6 px-5 py-5" onSubmit={handleSave}>
              {editorError ? (
                <p className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">{editorError}</p>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Label affiche">
                  <input
                    value={draft.label}
                    onChange={handleDraftChange("label")}
                    className="w-full border border-neutral-300 px-3 py-2 text-sm text-neutral-950 outline-none focus:border-neutral-950"
                  />
                </Field>
                <Field label="Statut">
                  <select
                    value={draft.active ? "true" : "false"}
                    onChange={handleDraftChange("active")}
                    className="w-full border border-neutral-300 px-3 py-2 text-sm text-neutral-950 outline-none focus:border-neutral-950"
                  >
                    <option value="false">Inactif</option>
                    <option value="true">Actif</option>
                  </select>
                </Field>
                <Field label="Placeholder">
                  <textarea
                    value={draft.placeholder}
                    onChange={handleDraftChange("placeholder")}
                    rows={3}
                    className="w-full border border-neutral-300 px-3 py-2 text-sm text-neutral-950 outline-none focus:border-neutral-950"
                  />
                </Field>
                <Field label="Nom partenaire">
                  <input
                    value={draft.partnerName ?? ""}
                    onChange={handleDraftChange("partnerName")}
                    className="w-full border border-neutral-300 px-3 py-2 text-sm text-neutral-950 outline-none focus:border-neutral-950"
                    placeholder="Exemple : Partenaire media"
                  />
                </Field>
                <Field label="URL partenaire">
                  <input
                    value={draft.linkUrl ?? ""}
                    onChange={handleDraftChange("linkUrl")}
                    className="w-full border border-neutral-300 px-3 py-2 text-sm text-neutral-950 outline-none focus:border-neutral-950"
                    placeholder="https://exemple.com"
                  />
                </Field>
                <Field label="Format">
                  <input
                    value={draft.format}
                    readOnly
                    className="w-full border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-600"
                  />
                </Field>
              </div>

              {draft.format === "banner" ? (
                <section className="space-y-3 border border-neutral-200 bg-white p-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-neutral-950">Photo du banner</p>
                    <p className="text-sm leading-6 text-neutral-600">
                      Importez une image JPG, PNG ou WEBP. Le fichier est enregistré localement dans ce navigateur.
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleMediaUpload}
                    className="block w-full text-sm text-neutral-700 file:mr-4 file:border-0 file:bg-neutral-950 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
                  />
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <Field label="URL image">
                      <input
                        value={draft.mediaUrl ?? ""}
                        onChange={handleDraftChange("mediaUrl")}
                        className="w-full border border-neutral-300 px-3 py-2 text-sm text-neutral-950 outline-none focus:border-neutral-950"
                        placeholder="data:image/... ou https://..."
                      />
                    </Field>
                    <div className="text-sm text-neutral-600">
                      {uploadLabel ? <p>Fichier : {uploadLabel}</p> : <p>Aucun fichier importe.</p>}
                    </div>
                  </div>
                </section>
              ) : null}

              <section className="border border-neutral-200 bg-neutral-50 p-4">
                <p className="text-sm font-semibold text-neutral-950">Apercu</p>
                <div className="mt-3 overflow-hidden border border-dashed border-neutral-300 bg-white">
                  {draft.mediaUrl ? (
                    <div className="relative aspect-[16/9] w-full bg-neutral-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={draft.mediaUrl}
                        alt={draft.altText ?? draft.label}
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-black/0 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/70 via-black/35 to-transparent px-4 py-3 text-left text-white">
                        <span className="line-clamp-2 text-xs font-semibold uppercase tracking-[0.08em]">
                          {draft.partnerName?.trim() || draft.label.trim()}
                        </span>
                        <span className="shrink-0 rounded-full border border-white/30 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em]">
                          Banner
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex min-h-20 items-center justify-center px-4 py-8 text-center text-sm text-neutral-600">
                      {previewText}
                    </div>
                  )}
                </div>
              </section>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  className="border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700"
                  onClick={handleCancel}
                >
                  Annuler
                </button>
                <button type="submit" className="border border-neutral-950 bg-neutral-950 px-4 py-2 text-sm font-semibold text-white">
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
        return;
      }

      reject(new Error("Invalid file result"));
    };
    reader.onerror = () => reject(reader.error ?? new Error("File read error"));
    reader.readAsDataURL(file);
  });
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
