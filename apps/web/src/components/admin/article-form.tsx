"use client";

import { useEffect } from "react";
import { imageQualityWarnings, DEFAULT_PHOTO_CREDIT } from "@/lib/media-quality";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArticleImage } from "@/components/media/article-image";
import { categories } from "@/data/mock-categories";
import { adminStatusLabels, articleContentToTextarea } from "@/lib/admin";
import { buildArticlePayload } from "@/lib/admin-articles-api";
import { normalizeArticleImageKind } from "@/lib/article-image";
import { MIN_PUBLISHED_ARTICLE_CHARACTERS } from "@/lib/editorial-rules";
import type { Article, ArticleImageKind, ArticleStatus, EditorialBadge } from "@/lib/types";

const statuses = Object.keys(adminStatusLabels) as ArticleStatus[];
const badges: EditorialBadge[] = ["Nouveau", "Mis à jour", "En direct", "Analyse", "Flash", "Vidéo"];
const imageKinds: Array<{ value: ArticleImageKind; label: string }> = [
  { value: "specific", label: "Specifique" },
  { value: "source", label: "Source / RSS" },
  { value: "stock", label: "Stock editorial" },
  { value: "generated", label: "Generee IA" },
  { value: "fallback", label: "Fallback editorial" },
];

type ArticleFormProps = {
  article?: Article;
  mode: "create" | "edit";
};

export function ArticleForm({ article, mode }: ArticleFormProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [contentLength, setContentLength] = useState(() => articleContentToTextarea(article).trim().length);
  const [selectedStatus, setSelectedStatus] = useState<ArticleStatus>(article?.status ?? "draft");
  const [findImagePending, setFindImagePending] = useState(false);
  const [findImageTheme, setFindImageTheme] = useState<string | null>(null);
  const operationLock = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  
  // Image form states for reactive previewing
  const [imageUrl, setImageUrl] = useState(article?.imageUrl ?? "");
  const [imageAlt, setImageAlt] = useState(article?.imageAlt ?? "");
  const [imageCredit, setImageCredit] = useState(article?.imageCredit ?? "");
  const [imageSource, setImageSource] = useState(article?.imageSource ?? "");
  const [imageKind, setImageKind] = useState(article?.imageKind ?? "");

  const [imageWarnings, setImageWarnings] = useState<string[]>([]);
  useEffect(() => {
    let cancelled = false;
    setImageWarnings([]);
    if (!imageUrl.trim()) return;
    const image = new Image();
    image.onload = () => { if (!cancelled) setImageWarnings(imageQualityWarnings(image.naturalWidth, image.naturalHeight)); };
    image.onerror = () => { if (!cancelled) setImageWarnings(["Image inaccessible : vérifiez son adresse."]); };
    image.src = imageUrl;
    return () => { cancelled = true; };
  }, [imageUrl]);

  const contentTooShort = contentLength < MIN_PUBLISHED_ARTICLE_CHARACTERS;
  const blockPublish = selectedStatus === "published" && contentTooShort;

  const previewCategory = article?.category ?? "france";
  const previewTitle = article?.title ?? "Apercu image article";
  const previewKind = normalizeArticleImageKind(imageKind || article?.imageKind, Boolean(imageUrl));
  const actionUrl = useMemo(
    () => (mode === "edit" && article?.id ? `/api/admin/articles/${encodeURIComponent(article.id)}` : "/api/admin/articles"),
    [article?.id, mode],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (operationLock.current) return;
    operationLock.current = true;
    setPending(true);
    setError(null);
    setMessage(null);

    try {
      const formData = new FormData(event.currentTarget);
      for (const key of ["scheduledAt", "publishedAt"]) {
        const date = formData.get(key);
        if (typeof date === "string" && date) formData.set(key, new Date(date).toISOString());
      }
      buildArticlePayload(formData);

      const response = await fetch(actionUrl, {
        method: mode === "edit" ? "PATCH" : "POST",
        headers: { accept: "application/json" },
        body: formData,
      });

      const data = (await response.json().catch(() => undefined)) as
        | { ok?: boolean; article?: { id?: string; slug?: string }; error?: string }
        | undefined;

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error ?? "La sauvegarde a echoue.");
      }

      setMessage(mode === "create" ? "Article cree." : "Article enregistre.");

      if (mode === "create" && data.article?.id) {
        router.push(`/admin/articles/${data.article.id}/edit`);
        router.refresh();
        return;
      }

      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inattendue.");
    } finally {
      operationLock.current = false;
      setPending(false);
    }
  }

  async function handleFindImage() {
    if (operationLock.current) return;
    operationLock.current = true;
    setFindImagePending(true);
    setError(null);
    setFindImageTheme(null);

    try {
      const form = formRef.current;
      if (!form) return;

      const title = new FormData(form).get("title") as string;
      const sourceUrl = new FormData(form).get("sourceUrl") as string;
      const category = new FormData(form).get("category") as string;
      const tagsRaw = new FormData(form).get("tags") as string;

      if (!title && !sourceUrl) {
        setError("Fournissez un titre ou une URL source pour chercher une image.");
        return;
      }

      const response = await fetch("/api/admin/images/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          sourceUrl,
          category,
          tags: tagsRaw ? tagsRaw.split(",").map((t) => t.trim()).filter(Boolean) : [],
        }),
      });

      const data = await response.json().catch(() => undefined);

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error ?? "Impossible de trouver une image.");
      }

      if (data.imageUrl) {
        setImageUrl(data.imageUrl);
        setImageAlt(data.imageAlt ?? "");
        setImageCredit(data.imageCredit ?? "");
        setImageSource(data.imageSource ?? "");
        setImageKind(data.imageKind ?? "fallback");

        if (data.provider || data.imageKind) {
          setFindImageTheme(`${data.imageKind} (${data.provider ?? "local"})`);
        }
        setMessage(`Image résolue : ${data.imageAlt || "Description prête"}`);
      } else {
        setMessage("Aucune image source trouvée. Utilisation du fallback automatique.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inattendue.");
    } finally {
      operationLock.current = false;
      setFindImagePending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
      <div className="space-y-6">
        <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-neutral-950">1. Rédiger l’article</h2>
          <div className="mt-4 grid gap-4 sm:mt-5">
            <Field label="Titre">
              <input name="title" defaultValue={article?.title} className={inputClassName} />
            </Field>
            <Field label="Adresse de la page">
              <input name="slug" defaultValue={article?.slug} placeholder="titre-editorial-propre" className={inputClassName} />
            </Field>
            <Field label="Chapo / resume">
              <textarea name="excerpt" defaultValue={article?.excerpt} rows={4} className={textareaClassName} />
            </Field>
            <Field label="Contenu">
              <textarea
                name="content"
                defaultValue={articleContentToTextarea(article)}
                onChange={(event) => setContentLength(event.currentTarget.value.trim().length)}
                rows={12}
                placeholder={"Contexte\n...\n\nLes faits\n...\n\nCe qu'il faut retenir\n..."}
                className={textareaClassName}
              />
              <p className={`mt-1 text-xs font-medium ${contentTooShort ? "text-amber-700" : "text-emerald-700"}`}>
                {contentLength.toLocaleString("fr-FR")} / {MIN_PUBLISHED_ARTICLE_CHARACTERS.toLocaleString("fr-FR")} caractères
                {contentTooShort
                  ? ` — encore ${(MIN_PUBLISHED_ARTICLE_CHARACTERS - contentLength).toLocaleString("fr-FR")} avant publication.`
                  : " — longueur minimale atteinte."}
              </p>
            </Field>
          </div>
        </section>

        <details className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
          <summary className="min-h-11 cursor-pointer text-lg font-semibold text-neutral-950">Référencement et tags</summary>
          <div className="mt-5 grid gap-4">
            {mode === "create" ? (
              <>
                <Field label="Titre SEO">
                  <input name="seoTitle" defaultValue={article?.seoTitle ?? article?.title} className={inputClassName} />
                </Field>
                <Field label="Description SEO">
                  <textarea name="seoDescription" defaultValue={article?.seoDescription ?? article?.excerpt} rows={3} className={textareaClassName} />
                </Field>
              </>
            ) : (
              <p className="text-sm text-neutral-600">Titre SEO, description et image de partage : panneau « Partage et référencement » sous le formulaire.</p>
            )}
            <Field label="Tags">
              <input name="tags" defaultValue={article?.tags?.join(", ")} placeholder="France, Sante, Meteo" className={inputClassName} />
            </Field>
          </div>
        </details>
      </div>

      <aside className="space-y-6">
        <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-neutral-950 sm:text-lg">2. Choisir la publication</h2>
          <div className="mt-4 grid gap-4 sm:mt-5">
            <Field label="Categorie">
              <select name="category" defaultValue={article?.category ?? "france"} className={inputClassName}>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Statut">
              <select name="status" defaultValue={article?.status ?? "draft"} onChange={(e) => setSelectedStatus(e.target.value as ArticleStatus)} className={inputClassName}>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {adminStatusLabels[status]}
                  </option>
                ))}
              </select>
              {blockPublish ? (
                <p className="mt-1 text-xs font-medium text-red-700">
                  Publication bloquee : article trop court ({contentLength.toLocaleString("fr-FR")} / {MIN_PUBLISHED_ARTICLE_CHARACTERS.toLocaleString("fr-FR")} caractères).
                </p>
              ) : null}
            </Field>
            <Field label="Date de publication">
              <input name="publishedAt" type="datetime-local" defaultValue={toDateTimeLocal(article?.publishedAt)} className={inputClassName} />
            </Field>
            <p className="text-xs text-neutral-600">Dates dans votre fuseau horaire : {Intl.DateTimeFormat().resolvedOptions().timeZone}. Choisissez le statut « Programmé » pour une publication future.</p>
            <Field label="Publication programmée">
              <input name="scheduledAt" type="datetime-local" required={selectedStatus === "scheduled"} defaultValue={toDateTimeLocal(article?.scheduledAt)} className={inputClassName} />
            </Field>
            <Field label="Score éditorial">
              <input name="score" type="number" min="0" max="100" defaultValue={article?.score ?? 80} className={inputClassName} />
            </Field>
            <Field label="Badge">
              <select name="badge" defaultValue={article?.badge ?? ""} className={inputClassName}>
                <option value="">Aucun</option>
                {badges.map((badge) => (
                  <option key={badge} value={badge}>
                    {badge}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-neutral-950 sm:text-lg">3. Ajouter une image et sa source</h2>
          <div className="mt-4 grid gap-4 sm:mt-5">
            <p className="text-sm leading-6 text-neutral-600">
              Utiliser une image coherente avec le sujet. Ne pas utiliser d&apos;image trompeuse. Si aucune image fiable n&apos;est
              disponible, laisser vide : Bobo News utilisera une illustration editoriale adaptee.
            </p>
            <div className="overflow-hidden border border-neutral-200 bg-neutral-50">
              <ArticleImage
                src={imageUrl}
                alt={imageAlt || previewTitle}
                category={previewCategory}
                imageKind={previewKind}
                imageCredit={imageCredit}
                imageSource={imageSource}
                ratio="hero"
                id={article?.id ?? "admin-preview"}
                slug={article?.slug ?? "admin-preview"}
                title={previewTitle}
                tags={article?.tags}
                className="h-44 min-h-0"
              />
            </div>
            <Field label="Image principale">
              <input name="imageUrl" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="/media/image.jpg" className={inputClassName} />
            </Field>
            {imageWarnings.length ? <ul role="status" className="space-y-1 text-sm text-amber-800">{imageWarnings.map((warning) => <li key={warning}>{warning}</li>)}</ul> : null}
            <details className="min-w-0 rounded-lg border border-neutral-200 p-3">
              <summary className="min-h-11 cursor-pointer text-sm font-semibold text-neutral-700">Description et crédits de l’image</summary>
              <div className="mt-3 grid gap-4">
            <Field label="Description de l’image">
              <input name="imageAlt" value={imageAlt} onChange={(e) => setImageAlt(e.target.value)} placeholder="Description courte et factuelle de l'image" className={inputClassName} />
            </Field>
            <Field label="Crédit photo / Source">
              <input name="imageCredit" placeholder={DEFAULT_PHOTO_CREDIT} value={imageCredit} onChange={(e) => setImageCredit(e.target.value)} className={inputClassName} />
            </Field>
            <Field label="Source image">
              <input name="imageSource" value={imageSource} onChange={(e) => setImageSource(e.target.value)} className={inputClassName} />
            </Field>
            <Field label="Type image">
              <select name="imageKind" value={previewKind} onChange={(e) => setImageKind(e.target.value as ArticleImageKind)} className={inputClassName}>
                {imageKinds.map((kind) => (
                  <option key={kind.value} value={kind.value}>
                    {kind.label}
                  </option>
                ))}
              </select>
            </Field>
              </div>
            </details>
            <Field label="Nom de la source">
              <input name="sourceName" defaultValue={article?.sourceName} className={inputClassName} />
            </Field>
            <Field label="Source URL">
              <input name="sourceUrl" defaultValue={article?.sourceUrl} className={inputClassName} />
            </Field>
            {findImageTheme ? (
              <p className="text-xs font-medium text-neutral-500">
                Theme detecte : <span className="text-neutral-950 uppercase tracking-wider">{findImageTheme}</span>
              </p>
            ) : null}
            <button
              type="button"
              disabled={findImagePending || pending} aria-busy={findImagePending}
              onClick={handleFindImage}
              className="w-full border border-neutral-300 bg-neutral-50 px-4 py-2 text-sm font-semibold text-neutral-950 hover:bg-neutral-100 disabled:opacity-50 touch-target"
            >
              {findImagePending ? <span className="inline-flex items-center gap-2"><LoaderCircle aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />Recherche en cours…</span> : "Trouver une image"}
            </button>
          </div>
        </section>

        <div className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
          {pending || findImagePending ? <p role="status" className="text-sm leading-6 text-neutral-600">{pending ? "Sauvegarde de l’article en cours…" : "Recherche d’une image adaptée au sujet…"}</p> : null}
          {message ? <p role="status" className="text-sm leading-6 text-emerald-700">{message}</p> : null}
          {error ? <p role="alert" className="text-sm leading-6 text-red-700">{error}</p> : null}
          {blockPublish ? (
            <p className="mt-4 text-sm leading-6 text-red-700">
              {mode === "create" ? "Creation" : "Enregistrement"} impossible en publie : l&apos;article doit contenir au moins{" "}
              {MIN_PUBLISHED_ARTICLE_CHARACTERS.toLocaleString("fr-FR")} caractères. Passez en brouillon pour sauvegarder.
            </p>
          ) : null}
          <button type="submit" disabled={pending || findImagePending || blockPublish} aria-busy={pending} className="mt-2 w-full bg-neutral-950 px-4 py-3 text-sm font-semibold text-white touch-target disabled:opacity-60">
            {pending ? <span className="inline-flex items-center gap-2"><LoaderCircle aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />Enregistrement en cours…</span> : blockPublish ? "Brouillon seulement" : mode === "create" ? "Creer l'article" : "Enregistrer les modifications"}
          </button>
        </div>
      </aside>
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium text-neutral-700">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

function toDateTimeLocal(value?: string) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

const inputClassName = "h-11 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950";
const textareaClassName = "w-full resize-y border border-neutral-300 px-3 py-2 text-sm leading-6 outline-none focus:border-neutral-950";

