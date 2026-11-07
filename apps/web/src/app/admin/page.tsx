import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminArticleActions } from "@/components/admin/admin-article-actions";
import { AdminShortcuts } from "@/components/admin/admin-shortcuts";
import { PipelineControlPanel } from "@/components/admin/pipeline-control-panel";
import { RepairArticlesPanel } from "@/components/admin/repair-articles-panel";
import { StatCard } from "@/components/admin/stat-card";
import { DashboardLiveKpis } from "@/components/admin/dashboard-live-kpis";
import { StatusBadge } from "@/components/admin/status-badge";
import { categoryLabels, formatAdminDate, getAdminStats, getDailyEditorialStatus, getLatestAdminArticles, getTopScoredAdminArticles } from "@/lib/admin";
import { getAdminArticles } from "@/services/articles.service";
import { isArticlePublishable, MIN_PUBLIC_ARTICLE_LENGTH } from "@/lib/editorial-rules";
import type { CategorySlug } from "@/lib/types";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin");

export default async function AdminDashboardPage() {
  const [stats, dailyStatus, latestArticles, topArticles, allAdminArticles] = await Promise.all([
    getAdminStats(),
    getDailyEditorialStatus(),
    getLatestAdminArticles(5),
    getTopScoredAdminArticles(5),
    getAdminArticles(),
  ]);

  const progressPercent = Math.min(100, Math.max(0, Math.round(dailyStatus.progress * 100)));
  const publishedInBase = allAdminArticles.filter(a => a.status === "published");
  const totalPublishedInBase = stats.published;
  const publicConforming = publishedInBase.filter(isArticlePublishable).length;
  const blockedPublic = publishedInBase.filter(a => !isArticlePublishable(a)).length;

  const contenuTropCourt = publishedInBase.filter(a => (a.content ?? "").trim().length < MIN_PUBLIC_ARTICLE_LENGTH).length;
  const imageStock = publishedInBase.filter(a => a.imageKind === "stock").length;
  const imageFallback = publishedInBase.filter(a => a.imageKind === "fallback").length;
  const imageManquante = publishedInBase.filter(a => !a.imageUrl || a.imageUrl.trim() === "").length;
  const errors = stats.errors;
  const upcoming = stats.upcoming;

  return (
    <>
      <AdminHeader
        title="Accueil"
        description="Vue d’ensemble : articles publiés, brouillons à relire et activité du jour."
        action={
          <Link href="/admin/articles/new" className="touch-target inline-flex items-center rounded-lg bg-[var(--bn-navy)] px-4 py-3 text-sm font-semibold text-white">
            Nouvel article
          </Link>
        }
      />
      <section className="mb-4 min-w-0 rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:mb-6 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">Publications du jour</h2>
            <p className="mt-1 text-xs text-neutral-500">Suivi des sept rubriques · heure de Paris</p>
          </div>
          <p className="shrink-0 text-3xl font-semibold tabular-nums text-[var(--bn-navy)]">
            {dailyStatus.totalPublished}
            <span className="text-base font-normal text-neutral-500"> / {dailyStatus.totalTarget}</span>
          </p>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded bg-[var(--bn-surface)]" role="progressbar" aria-label="Objectif éditorial du jour" aria-valuenow={progressPercent}>
          <div className="h-full bg-[var(--bn-navy)]" style={{ width: `${progressPercent}%` }} />
        </div>

        <ul className="mt-4 grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-4">
          {dailyStatus.categories.map((entry) => (
            <li key={entry.category} className="flex min-w-0 items-center justify-between gap-2 border-b border-[var(--bn-line)] py-2">
              <span className="min-w-0">
                <span className="block break-words text-sm font-medium text-neutral-800">{categoryLabels[entry.category as CategorySlug]}</span>
                <span
                  className={`text-xs font-semibold ${
                    entry.isComplete ? "text-emerald-700" : entry.belowMinimum ? "text-red-700" : "text-amber-700"
                  }`}
                >
                  {entry.isComplete ? "Complet" : entry.belowMinimum ? "En retard" : "En cours"}
                </span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-neutral-950">{entry.published} / {entry.quota}</span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Chiffres clés" className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Articles publiés" value={totalPublishedInBase} detail="Tous les articles publiés en base" />
        <StatCard label="Visibles en ligne" value={publicConforming} detail="Conformes aux règles éditoriales" />
        <StatCard label="Bloqués" value={blockedPublic} detail="Non conformes aux règles strictes" />
        <StatCard label="Brouillons" value={stats.drafts} detail="À compléter avant relecture" />
        <StatCard label="Programmés" value={stats.scheduled} detail="En attente de publication" />
        <StatCard label="Erreurs" value={errors} detail="À examiner dans les articles" />
        <StatCard label="Sans image" value={stats.missingImages} detail="Articles publiés sans photo" />
      </section>



      <section className="mt-5 min-w-0 rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:mt-8 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-neutral-950">À venir</h2>
          <Link href="/admin/articles?status=scheduled" className="touch-target inline-flex items-center text-sm font-semibold underline">Planning</Link>
        </div>
        {upcoming.length ? <ul className="mt-3 divide-y divide-neutral-200">
          {upcoming.map(article => <li key={article.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:justify-between sm:gap-2">
            <span className="min-w-0"><strong>{article.title}</strong> · {article.category}</span>
            <time className="shrink-0 text-neutral-600" dateTime={article.scheduled_at ?? undefined}>{article.scheduled_at ? formatAdminDate(article.scheduled_at) : "Date à définir"}</time>
          </li>)}
        </ul> : <p className="mt-3 text-sm text-neutral-600">Aucun article programmé.</p>}
      </section>

      <section className="mt-5 min-w-0 rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:mt-8 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">Qualité publique</h2>
            <p className="mt-1 text-xs text-neutral-500">Contrôle des {allAdminArticles.length} derniers articles chargés.</p>
          </div>
          {blockedPublic > 0 ? (
            <span className="shrink-0 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
              {blockedPublic} bloqué{blockedPublic > 1 ? "s" : ""}
            </span>
          ) : (
            <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              Conforme
            </span>
          )}
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {[
            { label: "Contenu trop court", value: contenuTropCourt, tone: "amber" },
            { label: "Image stock", value: imageStock, tone: "amber" },
            { label: "Image de repli", value: imageFallback, tone: "amber" },
            { label: "Image manquante", value: imageManquante, tone: "red" },
          ].map((item) => (
            <div key={item.label} className="min-w-0 rounded-lg bg-[var(--bn-surface)] p-3">
              <dt className="break-words text-xs font-medium leading-5 text-neutral-600">{item.label}</dt>
              <dd className={`mt-1 text-xl font-bold tabular-nums ${item.value > 0 ? (item.tone === "red" ? "text-red-600" : "text-amber-600") : "text-neutral-900"}`}>{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label="Audience en direct" className="mt-6 min-w-0">
        <DashboardLiveKpis />
      </section>

      <section aria-label="Automatisation éditoriale" className="mt-6 min-w-0">
        <PipelineControlPanel />
      </section>

      <details className="mt-6 rounded-xl min-w-0 rounded-xl border border-[var(--bn-line)] bg-white p-4">
        <summary className="min-h-11 cursor-pointer text-sm font-semibold">Réparation avancée des articles</summary>
        <RepairArticlesPanel />
      </details>

      {/* Sur mobile, la barre d'onglets et le menu remplacent les raccourcis. */}
      <section className="mt-6 hidden sm:mt-8 sm:block">
        <h2 className="mb-3 text-lg font-semibold text-neutral-950 sm:mb-4 sm:text-xl">Raccourcis</h2>
        <AdminShortcuts />
      </section>

      <div className="mt-5 grid min-w-0 items-start gap-5 sm:mt-8 sm:gap-6 xl:grid-cols-2">
        <details className="min-w-0 rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5">
          <summary className="min-h-11 cursor-pointer text-lg font-semibold text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bn-navy)]">Derniers articles créés ({latestArticles.length})</summary>
          <div className="mt-4 divide-y divide-neutral-200">
            {latestArticles.map((article) => (
              <article key={article.id} className="py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-neutral-500">{categoryLabels[article.category]}</span>
                </div>
                <h3 className="mt-1 break-words font-semibold leading-snug text-neutral-950">{article.title}</h3>
                <div className="mt-2">
                  <StatusBadge article={article} detailed />
                </div>
                <p className="mt-2 text-sm text-neutral-600">{formatAdminDate(article.publishedAt ?? article.updatedAt)}</p>
                <div className="mt-3">
                  <AdminArticleActions article={article} compact />
                </div>
              </article>
            ))}
          </div>
        </details>

        <details className="min-w-0 rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5">
          <summary className="min-h-11 cursor-pointer text-lg font-semibold text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bn-navy)]">Meilleurs scores éditoriaux ({topArticles.length})</summary>
          <div className="mt-4 divide-y divide-neutral-200">
            {topArticles.map((article) => (
              <article key={article.id} className="flex min-w-0 gap-3 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-neutral-950 text-sm font-semibold text-white">
                  {article.score ?? "-"}
                </div>
                <div className="min-w-0 break-words">
                  <p className="text-xs font-semibold text-neutral-500">{categoryLabels[article.category]}</p>
                  <h3 className="mt-1 font-semibold text-neutral-950">{article.title}</h3>
                </div>
              </article>
            ))}
          </div>
        </details>
      </div>
    </>
  );
}
