"use client";

import { useCallback, useEffect, useState } from "react";

type StrategyStatus = {
  ok: boolean;
  error?: string;
  perRun?: number;
  counts?: { published?: number; replaced?: number; queued?: number; kept?: number; remaining?: number; without_photo?: number };
  google?: { day: string; limit: number; reservedForNew: number; used: number; usedNew: number; usedBackfill: number; exhausted: string };
  recent?: Array<{ id: number; title: string; slug: string; image_url: string; image_credit?: string; provider?: string; source_page?: string; updated_at: string }>;
};

const PROVIDER_LABELS: Record<string, string> = {
  "google-cse": "Google Images",
  apify: "Google Images",
  "google-playwright": "Google Images",
  "bright-data": "Google Images",
  "article-source": "Article source",
  "wikimedia-commons": "Wikimedia",
  openverse: "Openverse",
};

/**
 * Suivi du remplacement automatique des photos : chaque article publié doit
 * avoir une vraie photo liée à son sujet (Google Images, puis photo de
 * l'article source, puis Wikimedia).
 */
export function PhotoStrategyPanel() {
  const [status, setStatus] = useState<StrategyStatus | null>(null);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/images/photo-strategy", { cache: "no-store" });
      setStatus((await response.json()) as StrategyStatus);
    } catch {
      setStatus({ ok: false, error: "Worker injoignable" });
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [load]);

  const runNow = async () => {
    setRunning(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/images/photo-strategy", { method: "POST" });
      const data = (await response.json()) as { ok: boolean; queued?: number; error?: string };
      setMessage(data.ok ? `${data.queued ?? 0} article${(data.queued ?? 0) > 1 ? "s" : ""} en cours de traitement.` : `Échec : ${data.error ?? "erreur inconnue"}`);
      await load();
    } catch {
      setMessage("Vérification indisponible. Réessayez dans quelques instants.");
    } finally {
      setRunning(false);
    }
  };

  const counts = status?.counts ?? {};
  const published = counts.published ?? 0;
  const done = counts.replaced ?? 0;
  const todo = (counts.remaining ?? 0) + (counts.queued ?? 0) + (counts.kept ?? 0);
  const progress = done + todo > 0 ? Math.round((done / (done + todo)) * 100) : 100;

  return (
    <section className="rounded-md border border-neutral-200 bg-white p-5" aria-labelledby="photo-strategy-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="photo-strategy-title" className="text-lg font-semibold text-neutral-950">
            Photos des articles
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-neutral-600">
            Chaque article reçoit une vraie photo liée à son sujet : Google Images et Wikimedia sont vérifiés visuellement : sujet cohérent, sans logo de média ni texte incrusté. Les photos des médias concurrents sont refusées. Les anciennes images sont contrôlées par lots de {status?.perRun ?? 6}, les plus récentes d’abord. Un article dont la photo est refusée revient en brouillon pour relecture, même après remplacement.
          </p>
        </div>
        <button type="button" onClick={runNow} disabled={running || !status?.ok} className="rounded bg-neutral-950 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50">
          {running ? "Lancement…" : "Vérifier les photos"}
        </button>
      </div>

      {status && !status.ok ? <p className="mt-4 text-sm text-red-700">Suivi indisponible : {status.error ?? "erreur"}</p> : null}
      {message ? <p className="mt-3 text-sm text-neutral-700" aria-live="polite">{message}</p> : null}

      {status?.ok ? (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Stat label="Articles publiés" value={published} />
            <Stat label="Photos vérifiées" value={counts.replaced ?? 0} />
            <Stat label="En cours" value={counts.queued ?? 0} />
            <Stat label="Restant à traiter" value={counts.remaining ?? 0} />
            <Stat label="À réessayer" value={counts.kept ?? 0} hint="contrôle ou recherche en attente" />
          </dl>
          <div className="mt-4">
            <div className="flex justify-between text-xs text-neutral-600">
              <span>Avancement</span>
              <span>{progress} %</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded bg-neutral-100" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Avancement du remplacement des photos">
              <div className="h-full bg-emerald-600 transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          </div>
          {status.google ? (
            <p className="mt-3 text-sm text-neutral-700">
              Crédits Google Images du jour : <strong>{status.google.used} / {status.google.limit}</strong> ({status.google.usedNew} nouveaux articles, {status.google.usedBackfill} rattrapage ; {status.google.reservedForNew} toujours réservés aux nouveaux articles).
              {status.google.exhausted ? <span className="text-amber-700"> Quota épuisé aujourd’hui : {status.google.exhausted.split(",").join(", ")}.</span> : null}
            </p>
          ) : null}
          {(counts.without_photo ?? 0) > 0 ? <p className="mt-3 text-sm font-medium text-red-700">{counts.without_photo} article(s) publié(s) sans photo.</p> : null}

          {status.recent?.length ? (
            <>
              <h3 className="mt-6 text-sm font-semibold text-neutral-900">Dernières photos vérifiées</h3>
              <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {status.recent.map((item) => (
                  <li key={item.id} className="overflow-hidden rounded border border-neutral-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.image_url} alt="" className="aspect-video w-full object-cover" loading="lazy" />
                    <div className="p-3">
                      <p className="line-clamp-2 text-sm font-medium text-neutral-900">{item.title}</p>
                      <p className="mt-1 text-xs text-neutral-500">
                        {PROVIDER_LABELS[item.provider ?? ""] ?? item.provider ?? "?"} · {item.image_credit ?? "Photo DR"}
                      </p>
                      {item.source_page ? (
                        <a href={item.source_page} target="_blank" rel="noreferrer" className="mt-1 block truncate text-xs text-blue-700 underline">
                          Page d’origine
                        </a>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded border border-neutral-200 p-3">
      <dt className="text-xs text-neutral-500">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums text-neutral-950">{value.toLocaleString("fr-FR")}</dd>
      {hint ? <p className="text-[11px] text-neutral-400">{hint}</p> : null}
    </div>
  );
}

