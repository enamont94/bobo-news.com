import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminShortcuts } from "@/components/admin/admin-shortcuts";
import { StatCard } from "@/components/admin/stat-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { categoryLabels, formatAdminDate, getAdminStats, getLatestAdminArticles, getTopScoredAdminArticles } from "@/lib/admin";

export default async function AdminDashboardPage() {
  const [stats, latestArticles, topArticles] = await Promise.all([
    getAdminStats(),
    getLatestAdminArticles(5),
    getTopScoredAdminArticles(5),
  ]);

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
