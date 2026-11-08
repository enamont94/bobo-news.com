"use client";

import { inspectImageFile, DEFAULT_PHOTO_CREDIT } from "@/lib/media-quality";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Bold, Check, Circle, Eye, Heading2, ImagePlus, Italic, Link2, List, Quote, Send, Trash2, Upload, Video, X } from "lucide-react";
import { OFFICIAL_CATEGORIES } from "@/config/categories";
import { MIN_ARTICLE_CHARACTERS, STATUS_LABELS, formatDate, submissionChecklist, type Submission } from "./types";

type SaveState = "idle" | "saving" | "saved" | "error";
type Upload = { kind: "image" | "video"; progress: number; error?: string } | null;

const EDITABLE = new Set(["draft", "changes_requested"]);

/**
 * Éditeur d'article du rédacteur : enregistrement automatique, mise en forme
 * simple (intertitres, gras, listes, citations, liens), photo et vidéo
 * (lien YouTube/Vimeo ou fichier), aperçu et vérifications avant envoi.
 */
export function ArticleEditor({ id }: { id: string }) {
  const router = useRouter();
  const [item, setItem] = useState<Submission | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const [upload, setUpload] = useState<Upload>(null);
  const [imageWarnings, setImageWarnings] = useState<string[]>([]);
  const [videoLink, setVideoLink] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef<Record<string, unknown>>({});
  const timer = useRef<number | undefined>(undefined);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch(`/api/writer/submissions/${id}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((payload: { ok?: boolean; submission?: Submission; error?: string }) => {
        if (payload.ok && payload.submission) {
          setItem(payload.submission);
          if (payload.submission.videoKind && payload.submission.videoKind !== "file") setVideoLink(payload.submission.videoUrl ?? "");
        } else setLoadError(payload.error ?? "Article introuvable.");
      })
      .catch(() => setLoadError("Impossible de charger l’article."));
  }, [id]);

  const editable = item ? EDITABLE.has(item.status) : false;

  const flush = useCallback(async () => {
    const changes = pending.current;
    pending.current = {};
    if (!Object.keys(changes).length) return true;
    setSave("saving");
    try {
      const response = await fetch(`/api/writer/submissions/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(changes) });
      const payload = (await response.json()) as { ok?: boolean; submission?: Submission; error?: string };
      if (!payload.ok) throw new Error(payload.error ?? "Enregistrement impossible.");
      setSave("saved");
      if (payload.submission) setItem((current) => (current ? { ...current, updatedAt: payload.submission!.updatedAt, videoUrl: payload.submission!.videoUrl, videoKind: payload.submission!.videoKind, imageUrl: payload.submission!.imageUrl } : payload.submission!));
      return true;
    } catch (error) {
      pending.current = { ...changes, ...pending.current };
      setSave("error");
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Enregistrement impossible." });
      return false;
    }
  }, [id]);

  // Enregistrement automatique 1,2 s après la dernière frappe, et à la fermeture de l'onglet.
  const update = (changes: Partial<Submission> & { videoLink?: string; removeVideo?: boolean; removeImage?: boolean }) => {
    if (!editable) return;
    setItem((current) => (current ? { ...current, ...changes } : current));
    pending.current = { ...pending.current, ...changes };
    setSave("saving");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), 1200);
  };

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length) {
        void flush();
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [flush]);

  const wrapSelection = (before: string, after = "", linePrefix = false) => {
    const textarea = contentRef.current;
    if (!textarea || !item) return;
    const { selectionStart: start, selectionEnd: end, value } = textarea;
    const selected = value.slice(start, end) || (linePrefix ? "" : "texte");
    if (linePrefix) {
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const block = value.slice(lineStart, end) || "";
      const prefixed = (block || "Votre texte").split("\n").map((line) => `${before}${line.replace(/^(#{2,3} |- |> )/, "")}`).join("\n");
      const next = value.slice(0, lineStart) + prefixed + value.slice(end);
      update({ content: next });
      requestAnimationFrame(() => textarea.setSelectionRange(lineStart, lineStart + prefixed.length));
      return;
    }
    const insertion = `${before}${selected}${after}`;
    const next = value.slice(0, start) + insertion + value.slice(end);
    update({ content: next });
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const insertLink = () => {
    const url = window.prompt("Adresse du lien (https://…)");
    if (url && /^https?:\/\//.test(url)) wrapSelection("[", `](${url})`);
  };

  const uploadFile = async (kind: "image" | "video", file: File) => {
    setMessage(null);
    const limit = kind === "image" ? 12 : 95;
    if (file.size > limit * 1024 * 1024) {
      setUpload({ kind, progress: 0, error: `Fichier trop lourd (${limit} Mo maximum).` });
      return;
    }
    if (kind === "image") {
      try { setImageWarnings(await inspectImageFile(file)); }
      catch { setUpload({ kind, progress: 0, error: "Image illisible : choisissez un fichier JPEG, PNG ou WebP valide." }); return; }
    }
    await flush();
    setUpload({ kind, progress: 0 });
    const grant = (await fetch(`/api/writer/submissions/${id}/upload-token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind }) }).then((response) => response.json()).catch(() => ({}))) as { ok?: boolean; uploadUrl?: string; error?: string };
    if (!grant.ok || !grant.uploadUrl) {
      setUpload({ kind, progress: 0, error: grant.error ?? "Envoi impossible." });
      return;
    }
    // XMLHttpRequest pour afficher la progression de l'envoi.
    const result = await new Promise<{ ok?: boolean; url?: string; error?: string }>((resolve) => {
      const request = new XMLHttpRequest();
      request.open("PUT", grant.uploadUrl!);
      request.setRequestHeader("content-type", file.type);
      request.upload.onprogress = (event) => event.lengthComputable && setUpload({ kind, progress: Math.round((event.loaded / event.total) * 100) });
      request.onload = () => {
        try {
          resolve(JSON.parse(request.responseText));
        } catch {
          resolve({ error: "Réponse inattendue du serveur." });
        }
      };
      request.onerror = () => resolve({ error: "Connexion interrompue pendant l’envoi." });
      request.send(file);
    });
    if (!result.ok || !result.url) {
      setUpload({ kind, progress: 0, error: result.error ?? "Envoi impossible." });
      return;
    }
    setUpload(null);
    setItem((current) => (current ? (kind === "image" ? { ...current, imageUrl: result.url! } : { ...current, videoUrl: result.url!, videoKind: "file" }) : current));
    if (kind === "video") setVideoLink("");
    setMessage({ tone: "success", text: kind === "image" ? "Photo ajoutée." : "Vidéo ajoutée." });
  };

  const submit = async () => {
    setSubmitting(true);
    setMessage(null);
    window.clearTimeout(timer.current);
    if (!(await flush())) {
      setSubmitting(false);
      return;
    }
    const payload = (await fetch(`/api/writer/submissions/${id}/submit`, { method: "POST" }).then((response) => response.json()).catch(() => ({}))) as { ok?: boolean; submission?: Submission; error?: string };
    setSubmitting(false);
    if (payload.ok && payload.submission) {
      setItem(payload.submission);
      setMessage({ tone: "success", text: "Article envoyé en relecture. Vous serez informé ici de la décision." });
    } else setMessage({ tone: "error", text: payload.error ?? "Envoi impossible." });
  };

  const remove = async () => {
    if (!window.confirm("Supprimer définitivement cet article ?")) return;
    const payload = (await fetch(`/api/writer/submissions/${id}`, { method: "DELETE" }).then((response) => response.json()).catch(() => ({}))) as { ok?: boolean; error?: string };
    if (payload.ok) router.push("/redaction");
    else setMessage({ tone: "error", text: payload.error ?? "Suppression impossible." });
  };

  const checklist = useMemo(() => (item ? submissionChecklist(item) : []), [item]);
  const ready = checklist.every((entry) => entry.ok);

  if (loadError) {
    return (
      <div className="redaction-editor">
        <p className="redaction-alert redaction-alert--error">{loadError}</p>
        <Link href="/redaction" className="redaction-btn">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Mes articles
        </Link>
      </div>
    );
  }
  if (!item) return <p className="redaction-muted">Chargement…</p>;

  const characters = item.content.trim().length;
  const words = item.content.trim() ? item.content.trim().split(/\s+/).length : 0;

  return (
    <div className="redaction-editor">
      <div className="redaction-editor__top">
        <Link href="/redaction" className="redaction-btn redaction-btn--ghost">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Mes articles
        </Link>
        <span className={`redaction-status redaction-status--${item.status}`}>{STATUS_LABELS[item.status]}</span>
        <span className="redaction-editor__save" aria-live="polite">
          {editable ? (save === "saving" ? "Enregistrement…" : save === "saved" ? "Enregistré" : save === "error" ? "Non enregistré" : `Modifié le ${formatDate(item.updatedAt)}`) : null}
        </span>
      </div>

      {item.status === "changes_requested" && item.reviewNote ? (
        <div className="redaction-alert redaction-alert--warning">
          <strong>Modifications demandées par la rédaction en chef</strong>
          <p>{item.reviewNote}</p>
        </div>
      ) : null}
      {item.status === "submitted" ? <p className="redaction-alert">Article en relecture : il n’est plus modifiable pour l’instant.</p> : null}
      {item.status === "rejected" ? (
        <div className="redaction-alert redaction-alert--error">
          <strong>Article refusé</strong>
          {item.reviewNote ? <p>{item.reviewNote}</p> : null}
        </div>
      ) : null}
      {item.status === "published" && item.articleSlug ? (
        <p className="redaction-alert redaction-alert--success">
          Publié le {formatDate(item.publishedAt)}.{" "}
          <a href={`/articles/${item.articleSlug}`} target="_blank" rel="noreferrer">
            Voir l’article en ligne
          </a>
        </p>
      ) : null}
      {message ? (
        <p className={`redaction-alert redaction-alert--${message.tone}`} role={message.tone === "error" ? "alert" : "status"}>
          {message.text}
        </p>
      ) : null}

      <div className="redaction-editor__grid">
        <div className="redaction-editor__main">
          <label className="redaction-field">
            <span>Titre</span>
            <input value={item.title} onChange={(event) => update({ title: event.target.value })} readOnly={!editable} maxLength={200} placeholder="Un titre clair et informatif" className="redaction-field__title" />
          </label>
          <label className="redaction-field">
            <span>Chapô</span>
            <textarea value={item.excerpt} onChange={(event) => update({ excerpt: event.target.value })} readOnly={!editable} maxLength={600} rows={3} placeholder="Deux ou trois phrases qui résument l’essentiel" />
          </label>

          <div className="redaction-field">
            <div className="redaction-field__row">
              <span>Texte de l’article</span>
              <button type="button" className="redaction-btn redaction-btn--ghost" onClick={() => setPreview((value) => !value)} aria-pressed={preview}>
                <Eye aria-hidden="true" className="h-4 w-4" /> {preview ? "Écrire" : "Aperçu"}
              </button>
            </div>
            {preview ? (
              <ArticlePreview item={item} />
            ) : (
              <>
                {editable ? (
                  <div className="redaction-toolbar" role="toolbar" aria-label="Mise en forme">
                    <button type="button" onClick={() => wrapSelection("## ", "", true)} title="Intertitre">
                      <Heading2 aria-hidden="true" className="h-4 w-4" />
                      <span className="sr-only">Intertitre</span>
                    </button>
                    <button type="button" onClick={() => wrapSelection("**", "**")} title="Gras">
                      <Bold aria-hidden="true" className="h-4 w-4" />
                      <span className="sr-only">Gras</span>
                    </button>
                    <button type="button" onClick={() => wrapSelection("*", "*")} title="Italique">
                      <Italic aria-hidden="true" className="h-4 w-4" />
                      <span className="sr-only">Italique</span>
                    </button>
                    <button type="button" onClick={() => wrapSelection("- ", "", true)} title="Liste">
                      <List aria-hidden="true" className="h-4 w-4" />
                      <span className="sr-only">Liste à puces</span>
                    </button>
                    <button type="button" onClick={() => wrapSelection("> ", "", true)} title="Citation">
                      <Quote aria-hidden="true" className="h-4 w-4" />
                      <span className="sr-only">Citation</span>
                    </button>
                    <button type="button" onClick={insertLink} title="Lien">
                      <Link2 aria-hidden="true" className="h-4 w-4" />
                      <span className="sr-only">Lien</span>
                    </button>
                  </div>
                ) : null}
                <textarea
                  ref={contentRef}
                  value={item.content}
                  onChange={(event) => update({ content: event.target.value })}
                  readOnly={!editable}
                  rows={22}
                  className="redaction-field__body"
                  placeholder={"Rédigez votre article ici.\n\nSéparez les paragraphes par une ligne vide.\nUtilisez « ## » pour un intertitre."}
                />
              </>
            )}
            <div className="redaction-meter" aria-label="Longueur du texte">
              <div className="redaction-meter__bar">
                <span style={{ width: `${Math.min(100, (characters / MIN_ARTICLE_CHARACTERS) * 100)}%` }} className={characters >= MIN_ARTICLE_CHARACTERS ? "is-ok" : undefined} />
              </div>
              <small>
                {characters.toLocaleString("fr-FR")} / {MIN_ARTICLE_CHARACTERS.toLocaleString("fr-FR")} caractères minimum · {words.toLocaleString("fr-FR")} mots · {Math.max(1, Math.round(words / 220))} min de lecture
              </small>
            </div>
          </div>
        </div>

        <aside className="redaction-editor__side">
          <section className="redaction-card">
            <h2>Rubrique</h2>
            <select value={item.category} onChange={(event) => update({ category: event.target.value })} disabled={!editable} aria-label="Rubrique">
              {OFFICIAL_CATEGORIES.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.label}
                </option>
              ))}
            </select>
          </section>

          <section className="redaction-card">
            <h2>Photo principale</h2>
            {item.imageUrl ? (
              <div className="redaction-media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.imageUrl} alt={item.imageAlt ?? ""} />
                {editable ? (
                  <button type="button" className="redaction-media__remove" onClick={() => update({ imageUrl: null, removeImage: true })} aria-label="Retirer la photo">
                    <X aria-hidden="true" className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            ) : null}
            {editable ? <DropZone kind="image" accept="image/jpeg,image/png,image/webp" label={item.imageUrl ? "Remplacer la photo" : "Ajouter une photo"} hint="JPEG, PNG ou WebP · 12 Mo max · format paysage" onFile={(file) => void uploadFile("image", file)} /> : null}
            {imageWarnings.length ? <ul role="status" className="text-sm text-amber-800">{imageWarnings.map((warning) => <li key={warning}>{warning}</li>)}</ul> : null}
            {upload?.kind === "image" ? <UploadState upload={upload} /> : null}
            <label className="redaction-field redaction-field--small">
              <span>Crédit photo / Source</span>
              <input value={item.imageCredit ?? ""} onChange={(event) => update({ imageCredit: event.target.value })} readOnly={!editable} placeholder={DEFAULT_PHOTO_CREDIT} />
            </label>
            <label className="redaction-field redaction-field--small">
              <span>Description de la photo</span>
              <input value={item.imageAlt ?? ""} onChange={(event) => update({ imageAlt: event.target.value })} readOnly={!editable} placeholder="Ce que montre la photo (accessibilité)" />
            </label>
          </section>

          <section className="redaction-card">
            <h2>
              Vidéo <small>(facultatif)</small>
            </h2>
            {item.videoUrl ? (
              <div className="redaction-media redaction-media--video">
                {item.videoKind === "file" ? <video src={item.videoUrl} controls preload="metadata" /> : <iframe src={item.videoUrl} title="Aperçu de la vidéo" allow="encrypted-media; picture-in-picture" allowFullScreen />}
                {editable ? (
                  <button type="button" className="redaction-media__remove" onClick={() => { update({ videoUrl: null, videoKind: null, removeVideo: true }); setVideoLink(""); }} aria-label="Retirer la vidéo">
                    <X aria-hidden="true" className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            ) : null}
            {editable ? (
              <>
                <label className="redaction-field redaction-field--small">
                  <span>Lien YouTube ou Vimeo</span>
                  <input
                    value={videoLink}
                    onChange={(event) => setVideoLink(event.target.value)}
                    onBlur={() => videoLink.trim() !== (item.videoKind !== "file" ? item.videoUrl ?? "" : "") && update({ videoLink: videoLink.trim() })}
                    placeholder="https://www.youtube.com/watch?v=…"
                    inputMode="url"
                  />
                </label>
                <DropZone kind="video" accept="video/mp4,video/webm,video/quicktime" label="Ou envoyer un fichier vidéo" hint="MP4, WebM ou MOV · 95 Mo max" onFile={(file) => void uploadFile("video", file)} />
                {upload?.kind === "video" ? <UploadState upload={upload} /> : null}
              </>
            ) : null}
          </section>

          <section className="redaction-card">
            <h2>Avant l’envoi</h2>
            <ul className="redaction-checklist">
              {checklist.map((entry) => (
                <li key={entry.label} className={entry.ok ? "is-ok" : undefined}>
                  {entry.ok ? <Check aria-hidden="true" className="h-4 w-4" /> : <Circle aria-hidden="true" className="h-4 w-4" />}
                  {entry.label}
                </li>
              ))}
            </ul>
            {editable ? (
              <>
                <button type="button" className="redaction-btn redaction-btn--primary redaction-btn--block" onClick={submit} disabled={!ready || submitting}>
                  <Send aria-hidden="true" className="h-4 w-4" />
                  {submitting ? "Envoi…" : "Envoyer en relecture"}
                </button>
                <button type="button" className="redaction-btn redaction-btn--danger redaction-btn--block" onClick={remove}>
                  <Trash2 aria-hidden="true" className="h-4 w-4" /> Supprimer
                </button>
              </>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}

function DropZone({ kind, accept, label, hint, onFile }: { kind: "image" | "video"; accept: string; label: string; hint: string; onFile: (file: File) => void }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div
      className={`redaction-drop${over ? " is-over" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) onFile(file);
      }}
    >
      <button type="button" onClick={() => inputRef.current?.click()}>
        {kind === "image" ? <ImagePlus aria-hidden="true" className="h-5 w-5" /> : <Video aria-hidden="true" className="h-5 w-5" />}
        {label}
      </button>
      <small>{hint} · ou glissez-déposez</small>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}

function UploadState({ upload }: { upload: NonNullable<Upload> }) {
  if (upload.error) return <p className="redaction-alert redaction-alert--error">{upload.error}</p>;
  return (
    <div className="redaction-upload" role="status">
      <Upload aria-hidden="true" className="h-4 w-4" />
      <div className="redaction-meter__bar">
        <span style={{ width: `${upload.progress}%` }} />
      </div>
      <small>{upload.progress} %</small>
    </div>
  );
}

/** Aperçu proche du rendu public : intertitres, paragraphes, listes, citations, gras/italique et liens. */
function ArticlePreview({ item }: { item: Submission }) {
  const blocks = item.content.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
  return (
    <article className="redaction-preview">
      {item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.imageUrl} alt={item.imageAlt ?? ""} />
      ) : null}
      <h1>{item.title || "Titre de l’article"}</h1>
      <p className="redaction-preview__chapo">{item.excerpt}</p>
      {blocks.map((block, index) => {
        if (/^#{2,3} /.test(block)) return <h2 key={index}>{inline(block.replace(/^#{2,3} /, ""))}</h2>;
        if (block.split("\n").every((line) => line.startsWith("- "))) return <ul key={index}>{block.split("\n").map((line, lineIndex) => <li key={lineIndex}>{inline(line.slice(2))}</li>)}</ul>;
        if (block.startsWith("> ")) return <blockquote key={index}>{inline(block.replace(/^> ?/gm, ""))}</blockquote>;
        return <p key={index}>{inline(block)}</p>;
      })}
    </article>
  );
}

function inline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g);
  return parts.map((part, index) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(part)) return <em key={index}>{part.slice(1, -1)}</em>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
    return part;
  });
}

