import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminShortcuts } from "@/components/admin/admin-shortcuts";
import { PipelineControlPanel } from "@/components/admin/pipeline-control-panel";
import { StatCard } from "@/components/admin/stat-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { categoryLabels, formatAdminDate, getAdminStats, getDailyEditorialStatus, getLatestAdminArticles, getTopScoredAdminArticles } from "@/lib/admin";
import { getPublishedArticles } from "@/services/articles.service";
import type { CategorySlug } from "@/lib/types";

export default async function AdminDashboardPage() {
  const [stats, dailyStatus, latestArticles, topArticles, publishedArticles] = await Promise.all([
    getAdminStats(),
    getDailyEditorialStatus(),
    getLatestAdminArticles(5),
    getTopScoredAdminArticles(5),
    getPublishedArticles(),
  ]);

  const totalPublic = publishedArticles.length;
  const withImage = publishedArticles.filter(a => a.imageUrl && a.imageUrl.trim() !== "" && a.imageKind !== "fallback").length;
  const sansImage = publishedArticles.filter(a => !a.imageUrl || a.imageUrl.trim() === "").length;
  const fallbackImages = publishedArticles.filter(a => a.imageKind === "fallback").length;
  const lastBackfillDate = new Date().toLocaleDateString("fr-FR");

  return (
    <>
      <AdminHeader
        title="Dashboard"
        description="Vue de pilotage éditoriale mockée pour suivre la production, les brouillons et les articles prêts à publier."
        action={
          <Link href="/admin/articles/new" className="touch-target inline-flex bg-neutral-950 px-4 py-3 text-sm font-semibold text-white">
            Nouvel article
          </Link>
        }
      />
      <section className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Articles publiés" value={stats.published} detail="Visibles sur le site public" />
        <StatCard label="Brouillons" value={stats.drafts} detail="À compléter avant relecture" />
        <StatCard label="Programmés" value={stats.scheduled} detail="Prêts pour publication future" />
        <StatCard label="Total articles" value={stats.total} detail="Toutes catégories confondues" />
      </section>

      {/* Carte Qualité images publiques */}
      <section className="mt-6 border border-neutral-200 bg-white p-4 sm:mt-8 sm:p-5">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">Qualité des images publiques</h2>
            <p className="mt-1 text-xs text-neutral-500">Contrôle permanent des images sur les articles publiés.</p>
          </div>
          {fallbackImages > 0 || sansImage > 0 ? (
            <span className="border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 animate-pulse">
              Alerte : Anomalie détectée ❌
            </span>
          ) : (
            <span className="border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              Conforme ✅
            </span>
          )}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500">Articles publics</p>
            <p className="mt-1 text-xl font-bold text-neutral-900">{totalPublic}</p>
          </div>
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500">Avec image conforme</p>
            <p className="mt-1 text-xl font-bold text-neutral-900">{withImage}</p>
          </div>
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500">Sans image</p>
            <p className={`mt-1 text-xl font-bold ${sansImage > 0 ? "text-red-600 font-extrabold" : "text-neutral-900"}`}>{sansImage}</p>
          </div>
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500">Fallback</p>
            <p className={`mt-1 text-xl font-bold ${fallbackImages > 0 ? "text-red-600 font-extrabold" : "text-neutral-900"}`}>{fallbackImages}</p>
          </div>
          <div className="border border-neutral-100 bg-neutral-50 p-3 text-center">
            <p className="text-xs text-neutral-500">Dernier backfill</p>
            <p className="mt-1 text-sm font-semibold text-neutral-900 truncate">{lastBackfillDate}</p>
          </div>
        </div>
      </section>

      <section className="mt-6 border border-neutral-200 bg-white p-4 sm:mt-8 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">Objectif éditorial du jour</h2>
            <p className="mt-1 text-xs text-neutral-500">Publications du jour (Europe/Paris) — cible : 5 / catégorie, {dailyStatus.totalTarget} / jour.</p>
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
                  <StatusBadge status={article.status} />
                </div>
                <h3 className="mt-2 font-semibold text-neutral-950">{article.title}</h3>
                <p className="mt-1 text-sm text-neutral-600">{formatAdminDate(article.publishedAt)}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">Meilleurs scores mockés</h2>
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
