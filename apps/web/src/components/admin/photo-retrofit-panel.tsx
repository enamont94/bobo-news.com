"use client";

import { useCallback, useEffect, useState } from "react";

type Retrofit = {
  ok: boolean;
  error?: string;
  totals?: { published: number; enrolled: number; audited: number; processed: number; kept: number; replaced: number; noPhoto: number; errors: number; rolledBack: number; remaining: number; progressPercent: number };
  coverage?: {
    photoCoverageBeforePercent: number; verifiedPhotoCoverageBeforePercent: number;
    livePhotoCoveragePercent: number; liveVerifiedPhotoCoveragePercent: number; liveRightsVerifiedPercent: number;
    verifiedRightsAmongPhotosPercent: number; photosWithUnverifiedRights: number; withoutImage: number; duplicates: number; at?: string;
  };
  scores?: { averageBefore: number | null; averageAfter: number | null; replacedBefore: number | null; replacedAfter: number | null };
  licensesVerified?: number;
  licenses?: Array<{ license: string; provider: string; n: number }>;
  errorsTotal?: number;
  recentErrors?: Array<{ article_id: number; title: string; error: string }>;
  cost?: { euros: number; note: string };
  branding?: { version: string; published: number; branded: number; branded_photos: number; branded_editorial: number; errors: number; without_image: number } | null;
  run?: { startedAt: string | null; completedAt: string | null; batches: number; leaseActive: boolean; lastBatch: { at: string; processed: number; stopReason: string; durationMs: number } | null };
  flagged?: Array<{ article_id: number; slug: string; title: string; category: string; issues: string }>;
  recent?: Array<{ article_id: number; slug: string; title: string; state: string; score_before: number | null; score_after: number | null; provider_after: string | null; license_after: string | null }>;
};

const STATE_LABELS: Record<string, string> = { kept: "Conservée", replaced: "Remplacée", no_photo: "Sans photo libre", error: "Erreur", skipped: "Ignoré" };
const pct = (value?: number | null) => `${(value ?? 0).toLocaleString("fr-FR")} %`;

/**
 * Refonte photographique de tout le catalogue : audit, remplacement par des
 * photos libres de droits vérifiés, articles signalés sans photo convenable.
 */
export function PhotoRetrofitPanel() {
  const [data, setData] = useState<Retrofit | null>(null);
  const [launching, setLaunching] = useState(false);

  const load = useCallback(async (refresh = false) => {
    try {
      const response = await fetch(`/api/admin/images/retrofit${refresh ? "?refresh=1" : ""}`, { cache: "no-store" });
      setData((await response.json()) as Retrofit);
    } catch {
      setData({ ok: false, error: "Worker injoignable" });
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), 15_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  const relaunch = async () => {
    setLaunching(true);
    try { await fetch("/api/admin/images/retrofit", { method: "POST" }); await load(true); } finally { setLaunching(false); }
  };

  const t = data?.totals;
  const c = data?.coverage;

  return (
    <section className="rounded-md border border-neutral-200 bg-white p-5" aria-labelledby="photo-retrofit-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="photo-retrofit-title" className="text-lg font-semibold text-neutral-950">Refonte photographique du catalogue</h2>
          <p className="mt-1 max-w-3xl text-sm text-neutral-600">
            Chaque article publié est audité (photo absente, lien cassé, droits, pertinence, doublon, définition). Les photos non conformes sont remplacées par des photos gratuites sous licence libre vérifiée (Wikipédia, Wikimedia Commons, Openverse), recadrées en 16:9 avec crédit, légende et texte alternatif. Sans photo convenable, l’article reçoit le visuel éditorial et apparaît dans la liste ci-dessous. Lots de 50, reprise automatique.
          </p>
        </div>
        <div className="flex gap-2">
          <span className={`rounded-full px-3 py-2 text-xs font-semibold ${data?.run?.leaseActive ? "bg-blue-50 text-blue-800" : "bg-emerald-50 text-emerald-800"}`}>
            {data?.run?.completedAt ? "Catalogue traité" : data?.run?.leaseActive ? "Lot en cours" : "Automatique"}
          </span>
          <button type="button" onClick={relaunch} disabled={launching} className="rounded bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
            {launching ? "Lancement…" : "Relancer un lot"}
          </button>
        </div>
      </div>

      {data && !data.ok ? <p className="mt-4 text-sm text-red-700">Suivi indisponible : {data.error ?? "erreur"}</p> : null}

      {data?.ok && t && c ? (
        <>
          <div className="mt-4">
            <div className="flex justify-between text-xs text-neutral-600"><span>Articles traités</span><span>{t.processed.toLocaleString("fr-FR")} / {t.enrolled.toLocaleString("fr-FR")} ({pct(t.progressPercent)})</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded bg-neutral-100" role="progressbar" aria-valuenow={t.progressPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Avancement de la refonte">
              <div className="h-full bg-emerald-600 transition-[width]" style={{ width: `${t.progressPercent}%` }} />
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            <Stat label="Articles publiés" value={t.published} />
            <Stat label="Audités" value={t.audited} />
            <Stat label="Photos remplacées" value={t.replaced} />
            <Stat label="Photos conservées" value={t.kept} />
            <Stat label="Restant à traiter" value={t.remaining} />
            <Stat label="Sans photo libre" value={t.noPhoto} />
            <Stat label="Couverture photo" text={pct(c.livePhotoCoveragePercent)} hint={`avant : ${pct(c.photoCoverageBeforePercent)}`} />
            <Stat label="Photos aux droits vérifiés" text={pct(c.liveVerifiedPhotoCoveragePercent)} hint={`avant : ${pct(c.verifiedPhotoCoverageBeforePercent)}`} />
            <Stat label="Score moyen" text={`${data.scores?.averageBefore ?? "–"} → ${data.scores?.averageAfter ?? "–"}`} hint="sur 100, articles traités" />
            <Stat label="Licences vérifiées" value={data.licensesVerified ?? 0} />
            <Stat label="Erreurs" value={data.errorsTotal ?? 0} hint={`${t.errors} en attente de reprise`} />
            <Stat label="Coût total" text={`${(data.cost?.euros ?? 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}`} hint="aucune API payante" />
          </dl>
          {data.branding ? (
            <p className="mt-3 rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-900">
              Signature graphique (logo « Bobo-News.com » en haut à gauche, rubrique en haut à droite) :{" "}
              <strong>{data.branding.branded ?? 0} / {data.branding.published ?? 0}</strong> visuels signés
              ({data.branding.branded_photos ?? 0} photos, {data.branding.branded_editorial ?? 0} visuels éditoriaux) · erreurs : {data.branding.errors ?? 0} · photos d’origine conservées séparément
            </p>
          ) : null}
          <p className="mt-3 text-xs text-neutral-500">
            Photos encore publiées sans droits vérifiés : <strong>{c.photosWithUnverifiedRights}</strong> · doublons : {c.duplicates} · sans image : {c.withoutImage}
            {c.at ? ` · mesure du ${new Date(c.at).toLocaleString("fr-FR")}` : ""}
            {data.run?.lastBatch ? ` · dernier lot : ${data.run.lastBatch.processed} article(s) en ${Math.round(data.run.lastBatch.durationMs / 1000)} s${data.run.lastBatch.stopReason ? ` (${data.run.lastBatch.stopReason})` : ""}` : ""}
          </p>

          {data.recent?.length ? (
            <>
              <h3 className="mt-6 text-sm font-semibold text-neutral-900">Derniers articles traités</h3>
              <ul className="mt-2 divide-y divide-neutral-100 text-sm">
                {data.recent.map((item) => (
                  <li key={item.article_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <a href={`/${item.slug}`} target="_blank" rel="noreferrer" className="line-clamp-1 max-w-xl text-neutral-900 hover:underline">{item.title}</a>
                    <span className="text-xs text-neutral-500">{STATE_LABELS[item.state] ?? item.state} · score {item.score_before ?? "–"} → {item.score_after ?? "–"}{item.license_after ? ` · ${item.license_after}` : ""}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {data.flagged?.length ? (
            <details className="mt-6">
              <summary className="cursor-pointer text-sm font-semibold text-amber-800">{t.noPhoto} article(s) sans photo libre et pertinente (visuel éditorial)</summary>
              <ul className="mt-2 max-h-80 divide-y divide-neutral-100 overflow-y-auto text-sm">
                {data.flagged.map((item) => (
                  <li key={item.article_id} className="py-2">
                    <a href={`/${item.slug}`} target="_blank" rel="noreferrer" className="text-neutral-900 hover:underline">{item.title}</a>
                    <p className="text-xs text-neutral-500">{item.category} · {item.issues}</p>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          {data.recentErrors?.length ? (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold text-red-700">Erreurs récentes</summary>
              <ul className="mt-2 text-xs text-neutral-600">
                {data.recentErrors.map((item) => <li key={item.article_id}>#{item.article_id} {item.title} — {item.error}</li>)}
              </ul>
            </details>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function Stat({ label, value, text, hint }: { label: string; value?: number; text?: string; hint?: string }) {
  return (
    <div className="rounded border border-neutral-200 p-3">
      <dt className="text-xs text-neutral-500">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums text-neutral-950">{text ?? (value ?? 0).toLocaleString("fr-FR")}</dd>
      {hint ? <p className="text-[11px] text-neutral-400">{hint}</p> : null}
    </div>
  );
}
