"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2, Upload } from "lucide-react";
import { LinkPreview } from "@/components/admin/link-preview";

type Props = {
  slug: string;
  title: string;
  excerpt: string;
  categoryLabel: string;
  imageUrl?: string;
  initial?: { seoTitle: string | null; seoDescription: string | null; seoImageUrl: string | null };
};

const inputClass = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100";

/**
 * Titre SEO, description SEO et image de partage d'un article, avec l'aperçu
 * du lien. Champs vides : valeurs générées depuis le titre, le chapô et la photo.
 */
export function ArticleSharePanel({ slug, title, excerpt, categoryLabel, imageUrl, initial }: Props) {
  const [seoTitle, setSeoTitle] = useState(initial?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(initial?.seoDescription ?? "");
  const [seoImageUrl, setSeoImageUrl] = useState(initial?.seoImageUrl ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [previewImage, setPreviewImage] = useState("");
  const timer = useRef<number | undefined>(undefined);

  const headline = (seoTitle || title).replace(/\s*[-–—|]\s*Bobo News\s*$/i, "").trim();
  const description = (seoDescription || excerpt).replace(/\s+/g, " ").trim();

  useEffect(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (seoImageUrl) return setPreviewImage(seoImageUrl);
      const params = new URLSearchParams({ title: headline || "Titre", kicker: categoryLabel || "Actualité" });
      if (imageUrl?.startsWith("https://")) params.set("photo", imageUrl);
      setPreviewImage(`/api/admin/share-preview?${params.toString()}`);
    }, 700);
    return () => window.clearTimeout(timer.current);
  }, [headline, categoryLabel, imageUrl, seoImageUrl]);

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      return setMessage({ tone: "error", text: "Image JPEG, PNG ou WebP de 8 Mo maximum." });
    }
    setUploading(true);
    try {
      const tokenResponse = await fetch("/api/admin/podcasts/upload-token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "image" }) });
      const token = (await tokenResponse.json()) as { uploadUrl?: string; error?: string };
      if (!token.uploadUrl) throw new Error(token.error ?? "Envoi impossible.");
      const response = await fetch(token.uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "Envoi refusé.");
      setSeoImageUrl(result.url);
      setMessage({ tone: "success", text: "Image envoyée. Enregistrez pour l’appliquer." });
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Envoi impossible." });
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/article-seo/${encodeURIComponent(slug)}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ seoTitle, seoDescription, seoImageUrl }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? `Erreur ${response.status}`);
      setMessage({ tone: "success", text: "Réglages de partage enregistrés : ils sont en ligne." });
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Enregistrement impossible." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-6 grid gap-5 border border-neutral-200 bg-white p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_380px]" aria-labelledby="article-share-title">
      <div className="grid content-start gap-4">
        <div>
          <h2 id="article-share-title" className="text-lg font-semibold text-neutral-950">Partage et référencement</h2>
          <p className="mt-1 text-sm text-neutral-600">Champs vides : générés depuis le titre, le chapô et la photo de l’article.</p>
        </div>
        <label className="grid gap-1.5 text-sm font-medium text-neutral-800">Titre SEO
          <input value={seoTitle} maxLength={110} onChange={(event) => setSeoTitle(event.target.value)} placeholder={title} className={inputClass} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-neutral-800">Description SEO
          <textarea value={seoDescription} maxLength={300} rows={3} onChange={(event) => setSeoDescription(event.target.value)} placeholder={excerpt} className={inputClass} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-neutral-800">Image de partage (1200 × 630)
          <input type="url" value={seoImageUrl} onChange={(event) => setSeoImageUrl(event.target.value)} placeholder="Vide : carte générée avec la photo et le titre" className={inputClass} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-sm font-semibold text-[#0b2f8a] hover:bg-blue-100">
            {uploading ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Upload aria-hidden="true" className="h-4 w-4" />}
            {uploading ? "Envoi…" : "Envoyer une image"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ""; }} />
          </label>
          {seoImageUrl ? <button type="button" onClick={() => setSeoImageUrl("")} className="text-xs font-semibold text-red-700 hover:underline">Retirer l’image</button> : null}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={saving || uploading} onClick={save} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#0b2f8a] px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
            {saving ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : null} Enregistrer le partage
          </button>
          <a href={`https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(`https://bobo-news.com/articles/${slug}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline">Tester sur Facebook <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" /></a>
          <a href={`https://www.linkedin.com/post-inspector/inspect/${encodeURIComponent(`https://bobo-news.com/articles/${slug}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline">Tester sur LinkedIn <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" /></a>
        </div>
        {message ? <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "text-sm text-red-700" : "text-sm text-emerald-700"}>{message.text}</p> : null}
      </div>
      <LinkPreview title={`${headline || "Titre"} – Bobo News`} description={description.length > 160 ? `${description.slice(0, 157).trimEnd()}…` : description} imageUrl={previewImage} path={`/articles/${slug}`} />
    </section>
  );
}
