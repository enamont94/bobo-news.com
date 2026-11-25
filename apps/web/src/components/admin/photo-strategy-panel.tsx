"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

type StrategyStatus = {
  ok: boolean;
  error?: string;
  perRun?: number;
  counts?: { published?: number; replaced?: number; queued?: number; kept?: number; remaining?: number; without_photo?: number; internet?: number; ai_generated?: number };
  google?: { day: string; configured?: boolean; limit: number; reservedForNew: number; used: number; usedNew: number; usedBackfill: number; exhausted: string };
  ai?: { configured: boolean; generatedToday: number; failedToday: number };
  recent?: Array<{ id: number; title: string; slug: string; image_url: string; image_credit?: string; provider?: string; source_page?: string; updated_at: string }>;
};

const PROVIDER_LABELS: Record<string, string> = {
  "google-cse": "Photo internet",
  apify: "Photo internet",
  "google-playwright": "Photo internet",
  "bright-data": "Photo internet",
  "article-source": "Article source",
  "wikimedia-commons": "Wikimedia",
  openverse: "Openverse",
  pexels: "Pexels",
  "bobo-ai": "Image IA",
};

/**
 * Suivi des photos des articles. Ordre de priorité :
 *  1. photo trouvée sur internet (dans la limite du quota quotidien) ;
 *  2. sources libres sans quota (Wikipedia, Wikimedia, Openverse, Pexels) ;
 *  3. quota épuisé ou rien de valable : image générée par IA.
 */
export function PhotoStrategyPanel() {
  const [status, setStatus] = useState<StrategyStatus | null>(null);
  const [running, setRunning] = useState(false);
  const [runMessage, setRunMessage] = useState<string | null>(null);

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
    setRunMessage(null);
    try {
      const response = await fetch("/api/admin/images/photo-strategy", { method: "POST" });
      const data = (await response.json()) as { ok?: boolean; queued?: number; error?: string };
      setRunMessage(data.ok ? `${data.queued ?? 0} article(s) mis en file.` : `Échec : ${data.error ?? "erreur"}`);
      await load();
    } catch {
      setRunMessage("Échec : Worker injoignable");
    } finally {
      setRunning(false);
    }
  };

  const counts = status?.counts ?? {};
  const published = counts.published ?? 0;
  const done = counts.replaced ?? 0;
  const todo = (counts.remaining ?? 0) + (counts.queued ?? 0) + (counts.kept ?? 0);
  const progress = done + todo > 0 ? Math.round((done / (done + todo)) * 100) : 100;

  const google = status?.google;
  const quotaLimit = google?.limit ?? 0;
  const quotaUsed = Math.min(google?.used ?? 0, quotaLimit);
  const quotaPercent = quotaLimit > 0 ? Math.round((quotaUsed / quotaLimit) * 100) : 0;
  const providersExhausted = (google?.exhausted ?? "").split(",").filter(Boolean);
  const quotaExhausted = Boolean(google && quotaLimit > 0 && quotaUsed >= quotaLimit);
  const internetConfigured = google?.configured !== false;
  const generationActive = quotaExhausted || !internetConfigured;

  return (
    <section className="rounded-md border border-neutral-200 bg-white p-5" aria-labelledby="photo-strategy-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="photo-strategy-title" className="text-lg font-semibold text-neutral-950">
            Photos des articles
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-neutral-600">
            Chaque article reçoit en priorité une photo trouvée sur internet. Quand le quota de recherche du jour est épuisé, l’image est générée par IA. Toutes les images font au moins 1200×675 ; logos, filigranes, textes incrustés et photos de médias concurrents sont refusés.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void runNow()}
          disabled={running}
          className="rounded-md bg-neutral-950 px-3 py-2 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-60"
        >
          {running ? "Lancement…" : "Lancer un lot maintenant"}
        </button>
      </div>
      {runMessage ? <p className="mt-2 text-sm text-neutral-700" role="status">{runMessage}</p> : null}

      <ol className="mt-5 grid gap-3 sm:grid-cols-3">
        <PriorityStep rank={1} title="Photo trouvée sur internet" active={!generationActive}>
          Recherche d’images sur le web, dans la limite du quota quotidien.
        </PriorityStep>
        <PriorityStep rank={2} title="Sources libres" active={false}>
          Wikipedia, Wikimedia Commons, Openverse, Pexels : sans quota, en complément.
        </PriorityStep>
        <PriorityStep rank={3} title="Image générée par IA" active={generationActive}>
          Si le quota est épuisé ou qu’aucune photo ne convient. Signalée comme image IA.
        </PriorityStep>
      </ol>

      {status && !status.ok ? <p className="mt-4 text-sm text-red-700">Suivi indisponible : {status.error ?? "erreur"}</p> : null}

      {status?.ok ? (
        <>
          <div className="mt-5 rounded border border-neutral-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-neutral-900">Quota de recherche internet du jour</h3>
              <QuotaBadge configured={internetConfigured} exhausted={quotaExhausted} />
            </div>
            {internetConfigured ? (
              <>
                <div className="mt-2 flex justify-between text-xs text-neutral-600">
                  <span>{quotaUsed.toLocaleString("fr-FR")} / {quotaLimit.toLocaleString("fr-FR")} recherches</span>
                  <span>dont {google?.reservedForNew ?? 0} réservées aux nouveaux articles</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded bg-neutral-100" role="progressbar" aria-valuenow={quotaPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Quota de recherche internet utilisé">
                  <div className={`h-full transition-[width] ${quotaExhausted ? "bg-amber-500" : "bg-blue-600"}`} style={{ width: `${quotaPercent}%` }} />
                </div>
                {providersExhausted.length ? <p className="mt-2 text-xs text-amber-800">Fournisseurs épuisés aujourd’hui : {providersExhausted.join(", ")}</p> : null}
                <p className="mt-2 text-xs text-neutral-500">Remise à zéro à minuit, heure du Pacifique (9 h à Paris).</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-amber-800">Aucune clé de recherche d’images configurée sur le Worker (SERPER_API_KEY ou GOOGLE_IMAGE_SEARCH_API_KEY + GOOGLE_IMAGE_SEARCH_CX) : les images sont générées par IA.</p>
            )}
            {status.ai ? (
              <p className="mt-2 text-xs text-neutral-600">
                Images IA générées aujourd’hui : <strong>{status.ai.generatedToday}</strong>
                {status.ai.failedToday ? ` · ${status.ai.failedToday} échec(s)` : ""}
                {!status.ai.configured ? " · Workers AI non configuré" : ""}
              </p>
            ) : null}
          </div>

          <p className="mt-4 text-sm font-medium text-neutral-800" role="status">{todo > 0 ? `${todo} article(s) en attente de photo.` : "Aucun article en attente de photo."}</p>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Articles publiés" value={published} />
            <Stat label="Photos internet" value={counts.internet ?? 0} />
            <Stat label="Images IA" value={counts.ai_generated ?? 0} />
            <Stat label="En cours" value={counts.queued ?? 0} />
            <Stat label="Restant à traiter" value={counts.remaining ?? 0} />
            <Stat label="À réessayer" value={counts.kept ?? 0} />
          </dl>
          <div className="mt-4">
            <div className="flex justify-between text-xs text-neutral-600">
              <span>Articles illustrés</span>
              <span>{progress} %</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded bg-neutral-100" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Avancement de l’illustration des articles">
              <div className="h-full bg-emerald-600 transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          </div>
          {(counts.without_photo ?? 0) > 0 ? <p className="mt-3 text-sm font-medium text-red-700">{counts.without_photo} article(s) publié(s) sans photo.</p> : null}

          {status.recent?.length ? (
            <>
              <h3 className="mt-6 text-sm font-semibold text-neutral-900">Dernières images publiées</h3>
              <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {status.recent.map((item) => (
                  <li key={item.id} className="overflow-hidden rounded border border-neutral-200">
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.image_url} alt="" className="aspect-video w-full object-cover" loading="lazy" />
                      <span className={`absolute left-2 top-2 rounded px-2 py-0.5 text-[11px] font-semibold ${item.provider === "bobo-ai" ? "bg-violet-600 text-white" : "bg-white/90 text-neutral-900"}`}>
                        {PROVIDER_LABELS[item.provider ?? ""] ?? item.provider ?? "?"}
                      </span>
                    </div>
                    <div className="p-3">
                      <p className="line-clamp-2 text-sm font-medium text-neutral-900">{item.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-neutral-500">{item.image_credit ?? "Photo DR"}</p>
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

function PriorityStep({ rank, title, active, children }: { rank: number; title: string; active: boolean; children: ReactNode }) {
  return (
    <li className={`rounded border p-3 ${active ? "border-blue-600 bg-blue-50" : "border-neutral-200"}`}>
      <p className="flex items-center gap-2 text-sm font-semibold text-neutral-900">
        <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${active ? "bg-blue-600 text-white" : "bg-neutral-100 text-neutral-700"}`}>{rank}</span>
        {title}
        {active ? <span className="ml-auto text-[11px] font-semibold text-blue-700">En cours</span> : null}
      </p>
      <p className="mt-1 text-xs text-neutral-600">{children}</p>
    </li>
  );
}

function QuotaBadge({ configured, exhausted }: { configured: boolean; exhausted: boolean }) {
  if (!configured) return <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Non configuré — génération IA</span>;
  if (exhausted) return <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Quota épuisé — génération IA active</span>;
  return <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">Quota disponible</span>;
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded border border-neutral-200 p-3">
      <dt className="text-xs text-neutral-500">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums text-neutral-950">{value.toLocaleString("fr-FR")}</dd>
    </div>
  );
}
