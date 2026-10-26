"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Eye, EyeOff, Headphones, Loader2, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { LinkPreview } from "@/components/admin/link-preview";
import { cn } from "@/lib/utils";
import type { AdminPodcastEpisode } from "@/services/podcast-episodes.service";

type Draft = {
  id?: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  coverUrl: string;
  mediaUrl: string;
  mediaKind: string;
  publishedAt: string;
  duration: string;
  status: "draft" | "published";
  seoTitle: string;
  seoDescription: string;
  seoImageUrl: string;
};

type Feedback = { tone: "success" | "error"; message: string } | null;

const AUDIO_ACCEPT = "audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/wav,audio/webm,video/mp4";
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";
const AUDIO_MAX = 95 * 1024 * 1024;
const IMAGE_MAX = 8 * 1024 * 1024;

const inputClass = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100";
const labelClass = "grid gap-1.5 text-sm font-medium text-neutral-800";
const buttonClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

function emptyDraft(): Draft {
  return { slug: "", title: "", description: "", category: "", coverUrl: "", mediaUrl: "", mediaKind: "", publishedAt: toLocalInput(new Date().toISOString()), duration: "", status: "draft", seoTitle: "", seoDescription: "", seoImageUrl: "" };
}

function toDraft(episode: AdminPodcastEpisode): Draft {
  return {
    id: episode.id,
    slug: episode.slug,
    title: episode.title,
    description: episode.description,
    category: episode.category ?? "",
    coverUrl: episode.coverUrl ?? "",
    mediaUrl: episode.mediaUrl ?? "",
    mediaKind: episode.mediaKind,
    publishedAt: toLocalInput(episode.publishedAt),
    duration: formatDurationInput(episode.durationSeconds),
    status: episode.status,
    seoTitle: episode.seoTitle ?? "",
    seoDescription: episode.seoDescription ?? "",
    seoImageUrl: episode.seoImageUrl ?? "",
  };
}

function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function formatDurationInput(seconds: number | null | undefined) {
  if (!seconds) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

/** « 1:02:30 », « 45:10 » ou « 45 » (minutes) → secondes. */
export function parseDurationInput(value: string): number | null | undefined {
  const text = value.trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) return Number(text) * 60;
  const parts = text.split(":");
  if (parts.length > 3 || parts.some((part) => !/^\d{1,2}$/.test(part))) return undefined;
  const numbers = parts.map(Number);
  if (numbers.slice(1).some((part) => part > 59)) return undefined;
  return numbers.reduce((total, part) => total * 60 + part, 0);
}

function detectPlatform(url: string, kind: string) {
  if (kind === "audio") return "Fichier audio";
  if (kind === "video") return "Fichier vidéo";
  try {
    const host = new URL(url).hostname.replace(/^(www|m|music)\./, "");
    if (host === "youtube.com" || host === "youtu.be") return "YouTube (lecteur intégré)";
    if (host === "open.spotify.com") return "Spotify (lecteur intégré)";
    if (host === "soundcloud.com") return "SoundCloud (lecteur intégré)";
    if (host === "podcasts.apple.com") return "Apple Podcasts (lecteur intégré)";
    if (host === "deezer.com") return "Deezer (lecteur intégré)";
    if (/\.(mp3|m4a|aac|ogg|wav|opus)$/i.test(new URL(url).pathname)) return "Fichier audio";
    return "Lien externe (bouton « Écouter »)";
  } catch {
    return "Adresse invalide";
  }
}

function formatDate(iso: string | null) {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

/** Envoi direct au stockage du Worker avec un jeton signé, avec progression. */
async function uploadFile(file: File, kind: "audio" | "image", onProgress: (percent: number) => void) {
  const tokenResponse = await fetch("/api/admin/podcasts/upload-token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind }) });
  const token = (await tokenResponse.json().catch(() => ({}))) as { uploadUrl?: string; error?: string };
  if (!tokenResponse.ok || !token.uploadUrl) throw new Error(token.error ?? "Envoi impossible.");
  return new Promise<{ url: string; mediaKind?: string }>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", token.uploadUrl!);
    request.setRequestHeader("content-type", file.type);
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(Math.round((event.loaded / event.total) * 100));
    request.onload = () => {
      const payload = (() => { try { return JSON.parse(request.responseText) as { url?: string; mediaKind?: string; error?: string }; } catch { return {}; } })() as { url?: string; mediaKind?: string; error?: string };
      if (request.status >= 200 && request.status < 300 && payload.url) resolve({ url: payload.url, mediaKind: payload.mediaKind });
      else reject(new Error(payload.error ?? `Envoi refusé (${request.status}).`));
    };
    request.onerror = () => reject(new Error("Connexion interrompue pendant l'envoi."));
    request.send(file);
  });
}

export function PodcastManager({ initialEpisodes, loadError }: { initialEpisodes: AdminPodcastEpisode[]; loadError?: string }) {
  const [episodes, setEpisodes] = useState(initialEpisodes);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(loadError ? { tone: "error", message: loadError } : null);
  const [upload, setUpload] = useState<{ field: string; percent: number } | null>(null);

  const categories = useMemo(() => [...new Set(episodes.map((episode) => episode.category).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, "fr")), [episodes]);
  const totals = useMemo(() => ({
    published: episodes.filter((episode) => episode.status === "published").length,
    drafts: episodes.filter((episode) => episode.status === "draft").length,
    plays: episodes.reduce((sum, episode) => sum + (episode.playCount ?? 0), 0),
  }), [episodes]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("fr-FR");
    return episodes.filter((episode) =>
      (statusFilter === "all" || episode.status === statusFilter) &&
      (!categoryFilter || episode.category === categoryFilter) &&
      (!needle || `${episode.title} ${episode.description} ${episode.category ?? ""}`.toLocaleLowerCase("fr-FR").includes(needle)));
  }, [episodes, query, statusFilter, categoryFilter]);
  const canReorder = filtered.length === episodes.length;

  function notify(tone: "success" | "error", message: string) {
    setFeedback({ tone, message });
  }

  async function request<T>(url: string, init: RequestInit) {
    const response = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init.headers ?? {}) } });
    const data = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) throw new Error(data.error ?? `Erreur ${response.status}`);
    return data;
  }

  function replaceEpisode(next: AdminPodcastEpisode) {
    setEpisodes((items) => (items.some((item) => item.id === next.id) ? items.map((item) => (item.id === next.id ? next : item)) : [next, ...items]));
  }

  async function save(nextStatus?: "draft" | "published") {
    if (!draft) return;
    const durationSeconds = parseDurationInput(draft.duration);
    if (durationSeconds === undefined) return notify("error", "Durée invalide : utilisez « 1:02:30 », « 45:10 » ou un nombre de minutes.");
    const status = nextStatus ?? draft.status;
    const body = {
      title: draft.title,
      ...(draft.slug.trim() ? { slug: draft.slug } : {}),
      description: draft.description,
      category: draft.category,
      coverUrl: draft.coverUrl,
      mediaUrl: draft.mediaUrl,
      ...(draft.mediaKind === "audio" || draft.mediaKind === "video" ? { mediaKind: draft.mediaKind } : {}),
      publishedAt: draft.publishedAt ? new Date(draft.publishedAt).toISOString() : null,
      durationSeconds,
      status,
      seoTitle: draft.seoTitle,
      seoDescription: draft.seoDescription,
      seoImageUrl: draft.seoImageUrl,
    };
    setSaving(true);
    try {
      const data = await request<{ episode: AdminPodcastEpisode }>(draft.id ? `/api/admin/podcasts/${draft.id}` : "/api/admin/podcasts", { method: draft.id ? "PATCH" : "POST", body: JSON.stringify(body) });
      replaceEpisode(data.episode);
      setDraft(toDraft(data.episode));
      notify("success", status === "published" ? "Épisode enregistré et en ligne sur /podcasts." : "Brouillon enregistré (non visible sur le site).");
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(episode: AdminPodcastEpisode) {
    setBusyId(episode.id);
    try {
      const status = episode.status === "published" ? "draft" : "published";
      const data = await request<{ episode: AdminPodcastEpisode }>(`/api/admin/podcasts/${episode.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      replaceEpisode(data.episode);
      notify("success", status === "published" ? `« ${episode.title} » est publié.` : `« ${episode.title} » est dépublié.`);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Action impossible.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(episode: AdminPodcastEpisode) {
    if (!window.confirm(`Supprimer définitivement « ${episode.title} » ? Les fichiers envoyés pour cet épisode seront aussi supprimés.`)) return;
    setBusyId(episode.id);
    try {
      await request(`/api/admin/podcasts/${episode.id}`, { method: "DELETE" });
      setEpisodes((items) => items.filter((item) => item.id !== episode.id));
      if (draft?.id === episode.id) setDraft(null);
      notify("success", `« ${episode.title} » a été supprimé.`);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Suppression impossible.");
    } finally {
      setBusyId(null);
    }
  }

  async function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= episodes.length) return;
    const previous = episodes;
    const next = [...episodes];
    [next[index], next[target]] = [next[target], next[index]];
    setEpisodes(next.map((episode, position) => ({ ...episode, sortOrder: position })));
    try {
      await request("/api/admin/podcasts/reorder", { method: "POST", body: JSON.stringify({ ids: next.map((episode) => episode.id) }) });
    } catch (error) {
      setEpisodes(previous);
      notify("error", error instanceof Error ? error.message : "Réorganisation impossible.");
    }
  }

  async function handleUpload(file: File | undefined, field: "coverUrl" | "mediaUrl" | "seoImageUrl") {
    if (!file) return;
    const kind = field === "mediaUrl" ? "audio" : "image";
    const allowed = (kind === "audio" ? AUDIO_ACCEPT : IMAGE_ACCEPT).split(",");
    if (!allowed.includes(file.type)) return notify("error", kind === "audio" ? "Format audio non accepté (MP3, M4A, AAC, OGG, WAV, WebM, MP4)." : "Format d'image non accepté (JPEG, PNG, WebP).");
    if (file.size > (kind === "audio" ? AUDIO_MAX : IMAGE_MAX)) return notify("error", `Fichier trop lourd (${kind === "audio" ? 95 : 8} Mo maximum).`);
    setUpload({ field, percent: 0 });
    try {
      const result = await uploadFile(file, kind, (percent) => setUpload({ field, percent }));
      setDraft((current) => current && { ...current, [field]: result.url, ...(field === "mediaUrl" ? { mediaKind: result.mediaKind ?? "audio" } : {}) });
      if (field === "mediaUrl" && file.type.startsWith("audio/")) readAudioDuration(file);
      notify("success", "Fichier envoyé. Pensez à enregistrer l'épisode.");
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Envoi impossible.");
    } finally {
      setUpload(null);
    }
  }

  // Durée lue dans le fichier audio, si le champ est encore vide.
  function readAudioDuration(file: File) {
    const audio = document.createElement("audio");
    const url = URL.createObjectURL(file);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      const seconds = Math.round(audio.duration);
      if (Number.isFinite(seconds) && seconds > 0) setDraft((current) => current && !current.duration.trim() ? { ...current, duration: formatDurationInput(seconds) } : current);
      URL.revokeObjectURL(url);
    };
    audio.src = url;
  }

  if (draft) {
    return (
      <PodcastEditor
        draft={draft}
        setDraft={setDraft}
        categories={categories}
        saving={saving}
        upload={upload}
        feedback={feedback}
        onBack={() => {
          setDraft(null);
          setFeedback(null);
        }}
        onSave={save}
        onUpload={handleUpload}
        playCount={episodes.find((episode) => episode.id === draft.id)?.playCount}
      />
    );
  }

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Épisodes" value={episodes.length} />
        <Stat label="Publiés" value={totals.published} />
        <Stat label="Brouillons" value={totals.drafts} />
        <Stat label="Écoutes" value={totals.plays} hint="Lancements du lecteur sur bobo-news.com" />
      </div>

      {feedback ? <FeedbackBanner feedback={feedback} /> : null}

      <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Rechercher un épisode</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un titre, une description…" className={cn(inputClass, "pl-9")} />
        </label>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className={cn(inputClass, "sm:w-40")} aria-label="Filtrer par statut">
          <option value="all">Tous les statuts</option>
          <option value="published">Publiés</option>
          <option value="draft">Brouillons</option>
        </select>
        <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className={cn(inputClass, "sm:w-44")} aria-label="Filtrer par catégorie">
          <option value="">Toutes les catégories</option>
          {categories.map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
        <button type="button" onClick={() => { setFeedback(null); setDraft(emptyDraft()); }} className={cn(buttonClass, "bg-[#0b2f8a] text-white hover:bg-blue-700")}>
          <Plus aria-hidden="true" className="h-4 w-4" /> Nouvel épisode
        </button>
      </div>

      {filtered.length ? (
        <ul className="grid gap-3">
          {filtered.map((episode) => {
            const index = episodes.findIndex((item) => item.id === episode.id);
            const busy = busyId === episode.id;
            return (
              <li key={episode.id} className="grid gap-3 rounded-xl border border-neutral-200 bg-white p-3 sm:grid-cols-[auto_72px_1fr_auto] sm:items-center">
                <div className="flex gap-1 sm:flex-col">
                  <button type="button" disabled={!canReorder || index === 0} onClick={() => move(index, -1)} className={cn(buttonClass, "min-h-8 border border-neutral-200 px-2 text-neutral-700 hover:bg-neutral-50")} aria-label={`Monter « ${episode.title} »`}><ArrowUp aria-hidden="true" className="h-4 w-4" /></button>
                  <button type="button" disabled={!canReorder || index === episodes.length - 1} onClick={() => move(index, 1)} className={cn(buttonClass, "min-h-8 border border-neutral-200 px-2 text-neutral-700 hover:bg-neutral-50")} aria-label={`Descendre « ${episode.title} »`}><ArrowDown aria-hidden="true" className="h-4 w-4" /></button>
                </div>
                <div className="hidden h-[72px] w-[72px] overflow-hidden rounded-lg bg-blue-50 sm:block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {episode.coverUrl ? <img src={episode.coverUrl} alt="" className="h-full w-full object-cover" /> : <Headphones aria-hidden="true" className="m-6 h-6 w-6 text-blue-600" />}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", episode.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>{episode.status === "published" ? "Publié" : "Brouillon"}</span>
                    {episode.category ? <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#0b2f8a]">{episode.category}</span> : null}
                    <span className="text-xs text-neutral-500">{formatDate(episode.publishedAt)} · {episode.playCount ?? 0} écoute{(episode.playCount ?? 0) > 1 ? "s" : ""}</span>
                  </div>
                  <p className="mt-1 truncate font-semibold text-neutral-950">{episode.title}</p>
                  <p className="truncate text-sm text-neutral-500">{episode.mediaUrl ? detectPlatform(episode.mediaUrl, episode.mediaKind) : "Aucun média"}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setFeedback(null); setDraft(toDraft(episode)); }} className={cn(buttonClass, "border border-neutral-200 text-neutral-800 hover:bg-neutral-50")}><Pencil aria-hidden="true" className="h-4 w-4" /> Modifier</button>
                  <button type="button" disabled={busy} onClick={() => togglePublish(episode)} className={cn(buttonClass, episode.status === "published" ? "border border-neutral-200 text-neutral-800 hover:bg-neutral-50" : "bg-blue-600 text-white hover:bg-blue-700")}>
                    {busy ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : episode.status === "published" ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
                    {episode.status === "published" ? "Dépublier" : "Publier"}
                  </button>
                  {episode.status === "published" ? <a href={`/podcasts/${episode.slug}`} target="_blank" rel="noopener" className={cn(buttonClass, "border border-neutral-200 text-neutral-800 hover:bg-neutral-50")} aria-label="Voir sur le site"><ExternalLink aria-hidden="true" className="h-4 w-4" /></a> : null}
                  <button type="button" disabled={busy} onClick={() => remove(episode)} className={cn(buttonClass, "border border-red-200 text-red-700 hover:bg-red-50")} aria-label={`Supprimer « ${episode.title} »`}><Trash2 aria-hidden="true" className="h-4 w-4" /></button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="grid justify-items-center gap-2 rounded-xl border border-dashed border-blue-200 bg-blue-50/50 px-4 py-10 text-center">
          <Headphones aria-hidden="true" className="h-8 w-8 text-blue-600" />
          <p className="font-semibold text-neutral-900">{episodes.length ? "Aucun épisode ne correspond à ces filtres." : "Aucun épisode pour le moment."}</p>
          {!episodes.length ? <p className="text-sm text-neutral-600">Ajoutez un fichier audio ou un lien YouTube, Spotify, SoundCloud, Apple Podcasts ou Deezer.</p> : null}
        </div>
      )}
      {!canReorder && episodes.length > 1 ? <p className="text-xs text-neutral-500">Videz la recherche et les filtres pour réorganiser l’ordre d’affichage.</p> : null}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-3" title={hint}>
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-[#0b2f8a]">{value.toLocaleString("fr-FR")}</p>
    </div>
  );
}

function FeedbackBanner({ feedback }: { feedback: NonNullable<Feedback> }) {
  return (
    <p role={feedback.tone === "error" ? "alert" : "status"} className={cn("rounded-lg border px-3 py-2 text-sm", feedback.tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800")}>
      {feedback.message}
    </p>
  );
}

type EditorProps = {
  draft: Draft;
  setDraft: (update: (current: Draft | null) => Draft | null) => void;
  categories: string[];
  saving: boolean;
  upload: { field: string; percent: number } | null;
  feedback: Feedback;
  playCount?: number;
  onBack: () => void;
  onSave: (status?: "draft" | "published") => void;
  onUpload: (file: File | undefined, field: "coverUrl" | "mediaUrl" | "seoImageUrl") => void;
};

function PodcastEditor({ draft, setDraft, categories, saving, upload, feedback, playCount, onBack, onSave, onUpload }: EditorProps) {
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => current && { ...current, [key]: value });
  const shareTitle = (draft.seoTitle || draft.title).trim();
  const shareDescription = (draft.seoDescription || draft.description).replace(/\s+/g, " ").trim().slice(0, 300);
  const [previewImage, setPreviewImage] = useState("");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (draft.seoImageUrl) return setPreviewImage(draft.seoImageUrl);
      const params = new URLSearchParams({ title: shareTitle || "Titre de l’épisode", kicker: draft.category || "Podcast", label: "podcast" });
      if (draft.coverUrl) params.set("photo", draft.coverUrl);
      setPreviewImage(`/api/admin/share-preview?${params.toString()}`);
    }, 700);
    return () => window.clearTimeout(timer.current);
  }, [shareTitle, draft.category, draft.coverUrl, draft.seoImageUrl]);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className={cn(buttonClass, "border border-neutral-200 text-neutral-800 hover:bg-neutral-50")}><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Liste des épisodes</button>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={saving || Boolean(upload)} onClick={() => onSave("draft")} className={cn(buttonClass, "border border-neutral-300 text-neutral-900 hover:bg-neutral-50")}>
            {draft.status === "published" ? "Dépublier et enregistrer" : "Enregistrer le brouillon"}
          </button>
          <button type="button" disabled={saving || Boolean(upload)} onClick={() => onSave("published")} className={cn(buttonClass, "bg-[#0b2f8a] text-white hover:bg-blue-700")}>
            {saving ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : null}
            {draft.status === "published" ? "Enregistrer (en ligne)" : "Publier"}
          </button>
        </div>
      </div>

      {feedback ? <FeedbackBanner feedback={feedback} /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
          <fieldset className="grid gap-4 rounded-xl border border-neutral-200 bg-white p-4">
            <legend className="px-1 text-sm font-bold text-[#0b2f8a]">Épisode</legend>
            <label className={labelClass}>Titre *
              <input required maxLength={200} value={draft.title} onChange={(event) => set("title", event.target.value)} className={inputClass} />
            </label>
            <label className={labelClass}>Description
              <textarea rows={6} maxLength={5000} value={draft.description} onChange={(event) => set("description", event.target.value)} className={inputClass} placeholder="Présentez l’invité, le sujet et ce que l’auditeur va apprendre." />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Catégorie
                <input list="podcast-categories" maxLength={60} value={draft.category} onChange={(event) => set("category", event.target.value)} className={inputClass} placeholder="Ex. Cinéma, Grand entretien" />
                <datalist id="podcast-categories">{categories.map((category) => <option key={category} value={category} />)}</datalist>
              </label>
              <label className={labelClass}>Adresse de la page
                <input maxLength={90} value={draft.slug} onChange={(event) => set("slug", event.target.value)} className={inputClass} placeholder="Générée depuis le titre" />
              </label>
              <label className={labelClass}>Date de publication
                <input type="datetime-local" value={draft.publishedAt} onChange={(event) => set("publishedAt", event.target.value)} className={inputClass} />
                <span className="text-xs font-normal text-neutral-500">Une date future programme la mise en ligne.</span>
              </label>
              <label className={labelClass}>Durée
                <input value={draft.duration} onChange={(event) => set("duration", event.target.value)} className={inputClass} placeholder="1:02:30 ou 45 (minutes)" inputMode="numeric" />
              </label>
            </div>
          </fieldset>

          <fieldset className="grid gap-4 rounded-xl border border-neutral-200 bg-white p-4">
            <legend className="px-1 text-sm font-bold text-[#0b2f8a]">Média</legend>
            <label className={labelClass}>Lien externe ou fichier
              <input type="url" value={draft.mediaUrl} onChange={(event) => { set("mediaUrl", event.target.value); set("mediaKind", ""); }} className={inputClass} placeholder="https://www.youtube.com/watch?v=… ou https://open.spotify.com/episode/…" />
              {draft.mediaUrl ? <span className="text-xs font-normal text-neutral-600">Détecté : {detectPlatform(draft.mediaUrl, draft.mediaKind)}</span> : null}
            </label>
            <UploadButton label="Envoyer un fichier audio" accept={AUDIO_ACCEPT} hint="MP3, M4A, AAC, OGG, WAV — 95 Mo maximum" progress={upload?.field === "mediaUrl" ? upload.percent : undefined} onFile={(file) => onUpload(file, "mediaUrl")} />
            {draft.mediaUrl && (draft.mediaKind === "audio" || /\.(mp3|m4a|aac|ogg|wav)$/i.test(draft.mediaUrl)) ? <audio controls preload="none" src={draft.mediaUrl} className="w-full" /> : null}
          </fieldset>

          <fieldset className="grid gap-4 rounded-xl border border-neutral-200 bg-white p-4">
            <legend className="px-1 text-sm font-bold text-[#0b2f8a]">Couverture</legend>
            <ImageField label="Image de couverture (carrée de préférence)" value={draft.coverUrl} onChange={(value) => set("coverUrl", value)} progress={upload?.field === "coverUrl" ? upload.percent : undefined} onFile={(file) => onUpload(file, "coverUrl")} />
          </fieldset>

          <fieldset className="grid gap-4 rounded-xl border border-neutral-200 bg-white p-4">
            <legend className="px-1 text-sm font-bold text-[#0b2f8a]">Référencement et partage</legend>
            <p className="text-xs text-neutral-500">Champs vides : générés automatiquement depuis le titre, la description et la couverture.</p>
            <label className={labelClass}>Titre SEO
              <input maxLength={110} value={draft.seoTitle} onChange={(event) => set("seoTitle", event.target.value)} className={inputClass} placeholder={draft.title} />
            </label>
            <label className={labelClass}>Description SEO
              <textarea rows={3} maxLength={300} value={draft.seoDescription} onChange={(event) => set("seoDescription", event.target.value)} className={inputClass} placeholder="Une ou deux phrases qui donnent envie d’écouter (160 caractères conseillés)." />
            </label>
            <ImageField label="Image de partage (1200 × 630)" value={draft.seoImageUrl} onChange={(value) => set("seoImageUrl", value)} progress={upload?.field === "seoImageUrl" ? upload.percent : undefined} onFile={(file) => onUpload(file, "seoImageUrl")} />
          </fieldset>
        </form>

        <aside className="grid content-start gap-5">
          <section className="grid gap-3 rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-bold text-[#0b2f8a]">Aperçu sur la page Podcasts</h2>
            <div className="overflow-hidden rounded-xl border border-neutral-200">
              <div className="aspect-[16/10] bg-blue-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {draft.coverUrl ? <img src={draft.coverUrl} alt="" className="h-full w-full object-cover" /> : <Headphones aria-hidden="true" className="m-auto mt-12 h-10 w-10 text-blue-600" />}
              </div>
              <div className="grid gap-1.5 p-3">
                <p className="text-xs font-semibold text-neutral-500">{[draft.category, draft.publishedAt ? new Date(draft.publishedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "", draft.duration].filter(Boolean).join(" · ")}</p>
                <p className="font-bold leading-snug text-neutral-950">{draft.title || "Titre de l’épisode"}</p>
                <p className="line-clamp-3 text-sm text-neutral-600">{draft.description || "Description de l’épisode."}</p>
              </div>
            </div>
            {draft.id && draft.status === "published" ? <a href={`/podcasts/${draft.slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline">Voir la page publique <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" /></a> : <p className="text-xs text-neutral-500">Brouillon : visible uniquement ici tant qu’il n’est pas publié.</p>}
            {typeof playCount === "number" ? <p className="text-sm text-neutral-700"><strong>{playCount.toLocaleString("fr-FR")}</strong> écoute{playCount > 1 ? "s" : ""} (lancements du lecteur sur le site)</p> : null}
          </section>
          <section className="grid gap-3 rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-bold text-[#0b2f8a]">Aperçu du lien partagé</h2>
            <LinkPreview title={`${shareTitle || "Titre de l’épisode"} – Bobo News Podcasts`} description={shareDescription} imageUrl={previewImage} path={`/podcasts/${draft.slug || "…"}`} />
          </section>
        </aside>
      </div>
    </div>
  );
}

function UploadButton({ label, accept, hint, progress, onFile }: { label: string; accept: string; hint: string; progress?: number; onFile: (file: File | undefined) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className={cn(buttonClass, "cursor-pointer border border-blue-200 bg-blue-50 text-[#0b2f8a] hover:bg-blue-100", progress !== undefined && "pointer-events-none opacity-60")}>
        {progress !== undefined ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Upload aria-hidden="true" className="h-4 w-4" />}
        {progress !== undefined ? `Envoi… ${progress} %` : label}
        <input type="file" accept={accept} className="sr-only" onChange={(event) => { onFile(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
      <span className="text-xs text-neutral-500">{hint}</span>
    </div>
  );
}

function ImageField({ label, value, onChange, progress, onFile }: { label: string; value: string; onChange: (value: string) => void; progress?: number; onFile: (file: File | undefined) => void }) {
  return (
    <div className="grid gap-2">
      <label className={labelClass}>{label}
        <input type="url" value={value} onChange={(event) => onChange(event.target.value)} className={inputClass} placeholder="https://…" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <UploadButton label="Envoyer une image" accept={IMAGE_ACCEPT} hint="JPEG, PNG ou WebP — 8 Mo maximum" progress={progress} onFile={onFile} />
        {value ? <button type="button" onClick={() => onChange("")} className="text-xs font-semibold text-red-700 hover:underline">Retirer</button> : null}
      </div>
    </div>
  );
}
