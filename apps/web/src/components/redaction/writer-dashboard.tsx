"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FilePlus2, Video } from "lucide-react";
import { OFFICIAL_CATEGORIES } from "@/config/categories";
import { STATUS_LABELS, formatDate, type Submission } from "./types";

/** Tableau de bord du rédacteur : ses articles, leur statut et la création d'un nouvel article. */
export function WriterDashboard({ writerName }: { writerName: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Submission[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/writer/submissions", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json())
      .then((payload: { ok?: boolean; submissions?: Submission[]; error?: string }) => {
        if (payload.ok) setItems(payload.submissions ?? []);
        else setError(payload.error ?? "Impossible de charger vos articles.");
      })
      .catch((reason: unknown) => {
        if (!(reason instanceof DOMException && reason.name === "AbortError")) setError("Impossible de charger vos articles.");
      });
    return () => controller.abort();
  }, []);

  const create = async () => {
    setCreating(true);
    const response = await fetch("/api/writer/submissions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ category: "france" }) });
    const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; submission?: { id: string }; error?: string };
    if (payload.ok && payload.submission) router.push(`/redaction/articles/${payload.submission.id}`);
    else {
      setError(payload.error ?? "Création impossible.");
      setCreating(false);
    }
  };

  const counts = (items ?? []).reduce<Record<string, number>>((acc, item) => ({ ...acc, [item.status]: (acc[item.status] ?? 0) + 1 }), {});

  return (
    <div className="redaction-home">
      <div className="redaction-home__head">
        <div>
          <h1>Bonjour {writerName.split(" ")[0]}</h1>
          <p>Rédigez vos articles, ajoutez photo et vidéo, puis envoyez-les en relecture. Le propriétaire du site les valide avant publication.</p>
        </div>
        <button type="button" className="redaction-btn redaction-btn--primary" onClick={create} disabled={creating}>
          <FilePlus2 aria-hidden="true" className="h-5 w-5" />
          {creating ? "Création…" : "Nouvel article"}
        </button>
      </div>

      <dl className="redaction-home__stats">
        {(["draft", "changes_requested", "submitted", "published"] as const).map((status) => (
          <div key={status}>
            <dt>{STATUS_LABELS[status]}</dt>
            <dd>{counts[status] ?? 0}</dd>
          </div>
        ))}
      </dl>

      {error ? <p className="redaction-alert redaction-alert--error" role="alert">{error}</p> : null}
      {items === null && !error ? <p className="redaction-muted">Chargement de vos articles…</p> : null}
      {items?.length === 0 ? (
        <div className="redaction-empty">
          <h2>Aucun article pour l’instant</h2>
          <p>Commencez votre premier article : il est enregistré automatiquement pendant que vous écrivez.</p>
        </div>
      ) : null}

      {items?.length ? (
        <ul className="redaction-list">
          {items.map((item) => (
            <li key={item.id}>
              <Link href={`/redaction/articles/${item.id}`} className="redaction-list__item">
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.imageUrl} alt="" className="redaction-list__thumb" loading="lazy" />
                ) : (
                  <span className="redaction-list__thumb redaction-list__thumb--empty" aria-hidden="true" />
                )}
                <span className="redaction-list__body">
                  <span className={`redaction-status redaction-status--${item.status}`}>{STATUS_LABELS[item.status]}</span>
                  <strong>{item.title || "Article sans titre"}</strong>
                  <small>
                    {OFFICIAL_CATEGORIES.find((category) => category.slug === item.category)?.label ?? item.category} · {item.characterCount.toLocaleString("fr-FR")} caractères · modifié le {formatDate(item.updatedAt)}
                    {item.videoUrl ? (
                      <>
                        {" · "}
                        <Video aria-label="avec vidéo" className="inline h-3.5 w-3.5" />
                      </>
                    ) : null}
                  </small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
