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
            Photos vérifiées automatiquement
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-neutral-600">
            Les photos sont recherchées, comparées au sujet et vérifiées automatiquement. Les images hors sujet, les logos de médias et les textes incrustés sont refusés. Si aucune photo ne convient, la recherche reprend automatiquement, au plus tôt une heure après la tentative précédente. Aucune action de votre part n’est nécessaire.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">Traitement automatique</span>
      </div>

      {status && !status.ok ? <p className="mt-4 text-sm text-red-700">Suivi indisponible : {status.error ?? "erreur"}</p> : null}

      {status?.ok ? (
        <>
          <p className="mt-4 text-sm font-medium text-neutral-800" role="status">{todo > 0 ? `${todo} article(s) en attente de vérification ou de photo adaptée.` : "Aucun article en attente de photo dans les données reçues."}</p>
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
            <details className="mt-4"><summary className="cursor-pointer text-xs text-neutral-500">Détails des quotas</summary><p className="mt-3 text-sm text-neutral-700">
              Crédits Google Images du jour : <strong>{status.google.used} / {status.google.limit}</strong> ({status.google.usedNew} nouveaux articles, {status.google.usedBackfill} rattrapage ; {status.google.reservedForNew} toujours réservés aux nouveaux articles).
              {status.google.exhausted ? <span className="text-amber-700"> Quota épuisé aujourd’hui : {status.google.exhausted.split(",").join(", ")}.</span> : null}
            </p></details>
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
                        {PROVIDER_LABELS[item.provider ?? ""] ?? item.provider ?? "?"} · {item.image_credit || "© BoboNews / BoboProd"}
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


