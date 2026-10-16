"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, ExternalLink, MessageSquareWarning, UserPlus, X } from "lucide-react";
import { OFFICIAL_CATEGORIES } from "@/config/categories";
import { STATUS_LABELS, formatDate, type Submission } from "@/components/redaction/types";

type Writer = { id: string; name: string; email: string; active: boolean; createdAt: string; lastLoginAt: string | null; publishedCount: number; pendingCount: number };

/** Bureau du rédacteur en chef : file de relecture, décision, et gestion des comptes rédacteurs. */
export function EditorialDesk() {
  const [submissions, setSubmissions] = useState<Submission[] | null>(null);
  const [writers, setWriters] = useState<Writer[] | null>(null);
  const [selected, setSelected] = useState<Submission | null>(null);
  const [filter, setFilter] = useState<"submitted" | "all">("submitted");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    const [subs, team] = await Promise.all([
      fetch("/api/admin/submissions", { cache: "no-store" }).then((response) => response.json()).catch(() => ({})),
      fetch("/api/admin/writers", { cache: "no-store" }).then((response) => response.json()).catch(() => ({})),
    ]);
    setSubmissions((subs as { submissions?: Submission[] }).submissions ?? []);
    setWriters((team as { writers?: Writer[] }).writers ?? []);
    if (!(subs as { ok?: boolean }).ok) setNotice({ tone: "error", text: (subs as { error?: string }).error ?? "Impossible de charger les articles des rédacteurs." });
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(first);
  }, [load]);

  const decide = async (action: "publish" | "request-changes" | "reject", submission: Submission, note?: string) => {
    const response = await fetch(`/api/admin/submissions/${submission.id}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note }) });
    const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; article?: { slug: string } };
    if (!payload.ok) {
      setNotice({ tone: "error", text: payload.error ?? "Action impossible." });
      return;
    }
    setNotice({ tone: "success", text: action === "publish" ? "Article publié sur le site." : action === "reject" ? "Article refusé." : "Demande de modifications envoyée au rédacteur." });
    setSelected(null);
    await load();
  };

  const visible = (submissions ?? []).filter((item) => (filter === "submitted" ? item.status === "submitted" : item.status !== "draft"));
  const pendingCount = (submissions ?? []).filter((item) => item.status === "submitted").length;

  return (
    <div className="desk">
      {notice ? (
        <p className={`redaction-alert redaction-alert--${notice.tone}`} role={notice.tone === "error" ? "alert" : "status"}>
          {notice.text}
        </p>
      ) : null}

      <section className="desk__section">
        <div className="desk__head">
          <h2>Articles des rédacteurs</h2>
          <div className="desk__tabs" role="tablist">
            <button type="button" role="tab" aria-selected={filter === "submitted"} onClick={() => setFilter("submitted")}>
              À relire {pendingCount ? <span>{pendingCount}</span> : null}
            </button>
            <button type="button" role="tab" aria-selected={filter === "all"} onClick={() => setFilter("all")}>
              Tous
            </button>
          </div>
        </div>
        {submissions === null ? <p className="redaction-muted">Chargement…</p> : null}
        {submissions && !visible.length ? <p className="redaction-muted">{filter === "submitted" ? "Aucun article en attente de relecture." : "Aucun article envoyé pour l’instant."}</p> : null}
        <ul className="redaction-list">
          {visible.map((item) => (
            <li key={item.id}>
              <button type="button" className="redaction-list__item desk__item" onClick={() => setSelected(item)}>
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.imageUrl} alt="" className="redaction-list__thumb" loading="lazy" />
                ) : (
                  <span className="redaction-list__thumb" aria-hidden="true" />
                )}
                <span className="redaction-list__body">
                  <span className={`redaction-status redaction-status--${item.status}`}>{STATUS_LABELS[item.status]}</span>
                  <strong>{item.title || "Sans titre"}</strong>
                  <small>
                    {item.writerName} · {OFFICIAL_CATEGORIES.find((category) => category.slug === item.category)?.label} · {item.characterCount.toLocaleString("fr-FR")} car. · {formatDate(item.submittedAt ?? item.updatedAt)}
                    {item.videoUrl ? " · vidéo" : ""}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <WritersManager writers={writers} onChange={load} onNotice={setNotice} />

      {selected ? <ReviewPanel submission={selected} onClose={() => setSelected(null)} onDecide={decide} /> : null}
    </div>
  );
}

function ReviewPanel({ submission, onClose, onDecide }: { submission: Submission; onClose: () => void; onDecide: (action: "publish" | "request-changes" | "reject", submission: Submission, note?: string) => Promise<void> }) {
  const [note, setNote] = useState(submission.reviewNote ?? "");
  const [busy, setBusy] = useState(false);
  const run = async (action: "publish" | "request-changes" | "reject") => {
    if (action !== "publish" && !note.trim()) {
      window.alert("Expliquez au rédacteur ce qu’il doit modifier (ou pourquoi l’article est refusé).");
      return;
    }
    setBusy(true);
    await onDecide(action, submission, note.trim() || undefined);
    setBusy(false);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const paragraphs = submission.content.split(/\n{2,}/).filter((block) => block.trim());
  return (
    <div className="desk-review" role="dialog" aria-modal="true" aria-label={`Relecture : ${submission.title}`}>
      <div className="desk-review__panel">
        <header className="desk-review__head">
          <div>
            <span className={`redaction-status redaction-status--${submission.status}`}>{STATUS_LABELS[submission.status]}</span>
            <p>
              Par {submission.writerName} · {submission.characterCount.toLocaleString("fr-FR")} caractères
            </p>
          </div>
          <button type="button" className="article-assistant__close" onClick={onClose} aria-label="Fermer">
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>
        <div className="desk-review__body">
          <article className="redaction-preview">
            {submission.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={submission.imageUrl} alt={submission.imageAlt ?? ""} />
            ) : null}
            {submission.imageCredit ? <p className="desk-review__credit">Photo : {submission.imageCredit}</p> : null}
            <h1>{submission.title}</h1>
            <p className="redaction-preview__chapo">{submission.excerpt}</p>
            {submission.videoUrl ? (
              <div className="redaction-media redaction-media--video">{submission.videoKind === "file" ? <video src={submission.videoUrl} controls preload="metadata" /> : <iframe src={submission.videoUrl} title="Vidéo" allowFullScreen />}</div>
            ) : null}
            {paragraphs.map((block, index) => (/^#{2,3} /.test(block) ? <h2 key={index}>{block.replace(/^#{2,3} /, "")}</h2> : <p key={index}>{block}</p>))}
          </article>
        </div>
        {submission.status === "published" && submission.articleSlug ? (
          <footer className="desk-review__actions">
            <a className="redaction-btn" href={`/articles/${submission.articleSlug}`} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" className="h-4 w-4" /> Voir l’article publié
            </a>
          </footer>
        ) : (
          <footer className="desk-review__actions">
            <label className="redaction-field">
              <span>Message au rédacteur (obligatoire pour une demande de modification ou un refus)</span>
              <textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ex. : vérifier la date du deuxième paragraphe, ajouter une source…" />
            </label>
            <div className="desk-review__buttons">
              <button type="button" className="redaction-btn redaction-btn--primary" onClick={() => run("publish")} disabled={busy}>
                <Check aria-hidden="true" className="h-4 w-4" /> Publier maintenant
              </button>
              <button type="button" className="redaction-btn" onClick={() => run("request-changes")} disabled={busy}>
                <MessageSquareWarning aria-hidden="true" className="h-4 w-4" /> Demander des modifications
              </button>
              <button type="button" className="redaction-btn redaction-btn--danger" onClick={() => run("reject")} disabled={busy}>
                <X aria-hidden="true" className="h-4 w-4" /> Refuser
              </button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}

function WritersManager({ writers, onChange, onNotice }: { writers: Writer[] | null; onChange: () => Promise<void>; onNotice: (notice: { tone: "success" | "error"; text: string }) => void }) {
  const [form, setForm] = useState({ name: "", email: "", password: generatePassword() });
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const payload = (await fetch("/api/admin/writers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(form) }).then((response) => response.json()).catch(() => ({}))) as { ok?: boolean; error?: string };
    setBusy(false);
    if (!payload.ok) {
      onNotice({ tone: "error", text: payload.error ?? "Création impossible." });
      return;
    }
    setCreated({ email: form.email, password: form.password });
    setForm({ name: "", email: "", password: generatePassword() });
    await onChange();
  };

  const toggle = async (writer: Writer) => {
    await fetch(`/api/admin/writers/${writer.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ active: !writer.active }) });
    await onChange();
  };

  const reset = async (writer: Writer) => {
    const password = generatePassword();
    const payload = (await fetch(`/api/admin/writers/${writer.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) }).then((response) => response.json()).catch(() => ({}))) as { ok?: boolean };
    if (payload.ok) setCreated({ email: writer.email, password });
  };

  return (
    <section className="desk__section">
      <div className="desk__head">
        <h2>Rédacteurs</h2>
      </div>
      <form className="desk__form" onSubmit={create}>
        <label className="redaction-field">
          <span>Nom</span>
          <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required minLength={2} placeholder="Prénom Nom" />
        </label>
        <label className="redaction-field">
          <span>E-mail (identifiant)</span>
          <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required placeholder="redacteur@exemple.fr" spellCheck={false} />
        </label>
        <label className="redaction-field">
          <span>Mot de passe (10 caractères min.)</span>
          <input value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required minLength={10} spellCheck={false} />
        </label>
        <button type="submit" className="redaction-btn redaction-btn--primary" disabled={busy}>
          <UserPlus aria-hidden="true" className="h-4 w-4" /> Créer l’accès
        </button>
      </form>
      {created ? (
        <div className="redaction-alert redaction-alert--success">
          <strong>Accès à transmettre au rédacteur</strong>
          <p>
            Adresse : bobo-news.com/admin-login (choisir « Rédacteur »)
            <br />
            Identifiant : {created.email}
            <br />
            Mot de passe : {created.password}
          </p>
          <button type="button" className="redaction-btn" onClick={() => void navigator.clipboard?.writeText(`Espace rédacteur Bobo News\nhttps://bobo-news.com/admin-login?role=redacteur\nIdentifiant : ${created.email}\nMot de passe : ${created.password}`)}>
            <Copy aria-hidden="true" className="h-4 w-4" /> Copier
          </button>
        </div>
      ) : null}
      {writers === null ? <p className="redaction-muted">Chargement…</p> : null}
      {writers?.length ? (
        <ul className="desk__writers">
          {writers.map((writer) => (
            <li key={writer.id} className={writer.active ? undefined : "is-off"}>
              <span>
                <strong>{writer.name}</strong>
                <small>
                  {writer.email} · {writer.publishedCount} publié{writer.publishedCount > 1 ? "s" : ""} · {writer.pendingCount} en relecture · {writer.lastLoginAt ? `dernière connexion ${formatDate(writer.lastLoginAt)}` : "jamais connecté"}
                </small>
              </span>
              <span className="desk__writer-actions">
                <button type="button" className="redaction-btn" onClick={() => void reset(writer)}>
                  Nouveau mot de passe
                </button>
                <button type="button" className={`redaction-btn${writer.active ? " redaction-btn--danger" : ""}`} onClick={() => void toggle(writer)}>
                  {writer.active ? "Désactiver" : "Réactiver"}
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : writers ? (
        <p className="redaction-muted">Aucun rédacteur : créez le premier accès ci-dessus.</p>
      ) : null}
    </section>
  );
}

function generatePassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const values = typeof crypto !== "undefined" ? crypto.getRandomValues(new Uint32Array(14)) : new Uint32Array(14);
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join("");
}
