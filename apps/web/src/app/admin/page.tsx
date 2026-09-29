import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminArticleActions } from "@/components/admin/admin-article-actions";
import { AdminShortcuts } from "@/components/admin/admin-shortcuts";
import { PipelineControlPanel } from "@/components/admin/pipeline-control-panel";
import { RepairArticlesPanel } from "@/components/admin/repair-articles-panel";
import { StatCard } from "@/components/admin/stat-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { categoryLabels, formatAdminDate, getAdminStats, getDailyEditorialStatus, getLatestAdminArticles, getTopScoredAdminArticles } from "@/lib/admin";
import { getAdminArticles } from "@/services/articles.service";
import { isArticlePublishable } from "@/lib/editorial-rules";
import type { CategorySlug } from "@/lib/types";

export default async function AdminDashboardPage() {
  const [stats, dailyStatus, latestArticles, topArticles, allAdminArticles] = await Promise.all([
    getAdminStats(),
    getDailyEditorialStatus(),
    getLatestAdminArticles(5),
    getTopScoredAdminArticles(5),
    getAdminArticles(),
  ]);

  const publishedInBase = allAdminArticles.filter(a => a.status === "published");
  const totalPublishedInBase = stats.published;
  const publicConforming = publishedInBase.filter(isArticlePublishable).length;
  const blockedPublic = publishedInBase.filter(a => !isArticlePublishable(a)).length;

  const contenuTropCourt = publishedInBase.filter(a => (a.content ?? "").trim().length < 10000).length;
  const imageStock = publishedInBase.filter(a => a.imageKind === "stock").length;
  const imageFallback = publishedInBase.filter(a => a.imageKind === "fallback").length;
  const imageManquante = publishedInBase.filter(a => !a.imageUrl || a.imageUrl.trim() === "").length;
  const errors = stats.errors;
  const upcoming = stats.upcoming;

  return (
    <>
      <AdminHeader
        title="Dashboard"
        description="Vue de pilotage éditoriale pour suivre la production, les brouillons et les articles conformes."
        action={
          <Link href="/admin/articles/new" className="touch-target inline-flex bg-neutral-950 px-4 py-3 text-sm font-semibold text-white">
            Nouvel article
          </Link>
        }
      />
      <section className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Articles publiés (Base)" value={totalPublishedInBase} detail="Tous les articles publiés en base" />
        <StatCard label="Public conforme" value={publicConforming} detail="Actuellement visibles en ligne" />
        <StatCard label="Bloqués public" value={blockedPublic} detail="Non conformes aux règles strictes" />
        <StatCard label="Brouillons" value={stats.drafts} detail="À compléter avant relecture" />
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Programmés" value={stats.scheduled} detail="En attente de publication" />
        <StatCard label="Erreurs éditoriales" value={errors} detail="À examiner dans les articles" />
        <StatCard label="Images manquantes" value={stats.missingImages} detail="Articles publiés en base" />
      </section>
      <section className="mt-6 border border-neutral-200 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-neutral-950">À venir</h2>
          <Link href="/admin/articles?status=scheduled" className="text-sm font-semibold underline">Voir le planning</Link>
        </div>
        {upcoming.length ? <ul className="mt-4 divide-y divide-neutral-200">
          {upcoming.map(article => <li key={article.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
            <span><strong>{article.title}</strong> · {article.category}</span>
            <time dateTime={article.scheduled_at ?? undefined}>{article.scheduled_at ? formatAdminDate(article.scheduled_at) : "Date à définir"}</time>
          </li>)}
        </ul> : <p className="mt-4 text-sm text-neutral-600">Aucun article programmé.</p>}
      </section>

      {/* Carte Qualité images publiques */}
      <section className="mt-6 border border-neutral-200 bg-white p-4 sm:mt-8 sm:p-5">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">Qualité et Conformité Publique</h2>
            <p className="mt-1 text-xs text-neutral-500">Contrôle des {allAdminArticles.length} derniers articles chargés dans le tableau de bord.</p>
          </div>
          {blockedPublic > 0 ? (
            <span className="border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 animate-pulse">
              Alerte : {blockedPublic} article(s) bloqué(s) ❌
            </span>
          ) : (
            <span className="border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              Conforme ✅
            </span>
          )}
        </div>
        <div className="mt-4 grid gap-3 grid-cols-2 sm:grid-cols-4 xl:grid-cols-7">
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500 font-medium">Publié en base</p>
            <p className="mt-1 text-xl font-bold text-neutral-900">{totalPublishedInBase}</p>
          </div>
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500 font-medium">Public conforme</p>
            <p className="mt-1 text-xl font-bold text-emerald-600">{publicConforming}</p>
          </div>
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500 font-medium">Bloqué public</p>
            <p className={`mt-1 text-xl font-bold ${blockedPublic > 0 ? "text-red-600 font-extrabold" : "text-neutral-900"}`}>{blockedPublic}</p>
          </div>
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500 font-medium">Contenu trop court</p>
            <p className={`mt-1 text-xl font-bold ${contenuTropCourt > 0 ? "text-amber-600 font-extrabold" : "text-neutral-900"}`}>{contenuTropCourt}</p>
          </div>
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500 font-medium">Image stock</p>
            <p className={`mt-1 text-xl font-bold ${imageStock > 0 ? "text-amber-600 font-extrabold" : "text-neutral-900"}`}>{imageStock}</p>
          </div>
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500 font-medium">Image fallback</p>
            <p className={`mt-1 text-xl font-bold ${imageFallback > 0 ? "text-amber-600 font-extrabold" : "text-neutral-900"}`}>{imageFallback}</p>
          </div>
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500 font-medium">Image manquante</p>
            <p className={`mt-1 text-xl font-bold ${imageManquante > 0 ? "text-red-600 font-extrabold" : "text-neutral-900"}`}>{imageManquante}</p>
          </div>
        </div>
      </section>

      <section className="mt-6 border border-neutral-200 bg-white p-4 sm:mt-8 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">Objectif éditorial du jour</h2>
            <p className="mt-1 text-xs text-neutral-500">Publications du jour (Europe/Paris) — cible : {dailyStatus.totalTarget} / jour.</p>
          </div>
          <p className="text-2xl font-semibold text-neutral-950">
            {dailyStatus.totalPublished}
            <span className="text-base font-normal text-neutral-500"> / {dailyStatus.totalTarget}</span>
          </p>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded bg-neutral-100">
          <div className="h-full bg-neutral-950" style={{ width: `${Math.round(dailyStatus.progress * 100)}%` }} />
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {dailyStatus.categories.map((entry) => (
            <div key={entry.category} className="flex items-center justify-between gap-3 border border-neutral-200 px-3 py-2">
              <span className="text-sm font-medium text-neutral-700">{categoryLabels[entry.category as CategorySlug]}</span>
              <span className="flex items-center gap-2">
                <span className="text-sm font-semibold text-neutral-950">{entry.published} / {entry.quota}</span>
                <span
                  className={`border px-2 py-0.5 text-xs font-semibold ${
                    entry.isComplete
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : entry.belowMinimum
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {entry.isComplete ? "Complet" : entry.belowMinimum ? "En retard" : "En cours"}
                </span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <PipelineControlPanel />
      <RepairArticlesPanel />

      <section className="mt-6 sm:mt-8">
        <h2 className="mb-3 text-lg font-semibold text-neutral-950 sm:mb-4 sm:text-xl">Raccourcis</h2>
        <AdminShortcuts />
      </section>

      <div className="mt-6 grid gap-6 sm:mt-8 xl:grid-cols-2">
        <section className="border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">Derniers articles créés</h2>
          <div className="mt-4 divide-y divide-neutral-200">
            {latestArticles.map((article) => (
              <article key={article.id} className="py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-neutral-500">{categoryLabels[article.category]}</span>
                </div>
                <h3 className="mt-2 font-semibold text-neutral-950">{article.title}</h3>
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
        </section>

        <section className="border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">Meilleurs scores éditoriaux</h2>
          <div className="mt-4 divide-y divide-neutral-200">
            {topArticles.map((article) => (
              <article key={article.id} className="flex gap-4 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-neutral-950 text-sm font-semibold text-white">
                  {article.score ?? "-"}
                </div>
                <div>
                  <p className="text-xs font-semibold text-neutral-500">{categoryLabels[article.category]}</p>
                  <h3 className="mt-1 font-semibold text-neutral-950">{article.title}</h3>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
