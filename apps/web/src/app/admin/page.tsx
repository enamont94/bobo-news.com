import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminShortcuts } from "@/components/admin/admin-shortcuts";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { PipelineControlPanel } from "@/components/admin/pipeline-control-panel";
import { RepairArticlesPanel } from "@/components/admin/repair-articles-panel";
import { DashboardLiveKpis } from "@/components/admin/dashboard-live-kpis";
import { EditorialDetails, EditorialTodo } from "@/components/admin/editorial-health-panel";
import { StatusBadge } from "@/components/admin/status-badge";
import { categoryLabels, formatAdminDate, getAdminStats, getDailyEditorialStatus, getLatestAdminArticles } from "@/lib/admin";
import type { CategorySlug } from "@/lib/types";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin");

function Figure({ label, value, hint, tone = "neutral" }: { label: string; value: string | number; hint?: string; tone?: "neutral" | "good" | "warn" }) {
  const color = tone === "good" ? "text-emerald-700" : tone === "warn" ? "text-amber-700" : "text-neutral-950";
  return (
    <div className="min-w-0 rounded-lg bg-[var(--bn-surface)] p-3 sm:p-4">
      <dt className="truncate text-xs font-medium text-neutral-600 sm:text-sm">{label}</dt>
      <dd className={`mt-1 text-2xl font-bold tabular-nums sm:text-3xl ${color}`}>{value}</dd>
      {hint ? <dd className="mt-1 truncate text-xs text-neutral-500">{hint}</dd> : null}
    </div>
  );
}

/**
 * Accueil admin en trois niveaux : l'essentiel du jour, ce qui demande une
 * action, puis le détail rangé dans des onglets.
 */
export default async function AdminDashboardPage() {
  const [stats, dailyStatus, latestArticles] = await Promise.all([
    getAdminStats(),
    getDailyEditorialStatus(),
    getLatestAdminArticles(5),
  ]);

  const progressPercent = Math.min(100, Math.max(0, Math.round(dailyStatus.progress * 100)));
  const quality = stats.quality;
  const late = dailyStatus.categories.filter((entry) => entry.belowMinimum && !entry.isComplete).map((entry) => categoryLabels[entry.category as CategorySlug]);

  const editorialTab = (
    <div className="space-y-4">
      <section className="rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5" aria-labelledby="daily-title">
        <h3 id="daily-title" className="text-base font-semibold text-neutral-950">Publications du jour par rubrique</h3>
        <ul className="mt-3 grid grid-cols-2 gap-x-4 xl:grid-cols-4">
          {dailyStatus.categories.map((entry) => (
            <li key={entry.category} className="flex min-w-0 items-center justify-between gap-2 border-b border-[var(--bn-line)] py-2">
              <span className="min-w-0">
                <span className="block break-words text-sm font-medium text-neutral-800">{categoryLabels[entry.category as CategorySlug]}</span>
                <span className={`text-xs font-semibold ${entry.isComplete ? "text-emerald-700" : entry.belowMinimum ? "text-red-700" : "text-amber-700"}`}>
                  {entry.isComplete ? "Complet" : entry.belowMinimum ? "En retard" : "En cours"}
                </span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-neutral-950">{entry.published} / {entry.quota}</span>
            </li>
          ))}
        </ul>
      </section>
      <EditorialDetails />
    </div>
  );

  const contentTab = (
    <div className="space-y-4">
      <section className="rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5" aria-labelledby="content-title">
        <h3 id="content-title" className="text-base font-semibold text-neutral-950">Catalogue</h3>
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Figure label="Publiés" value={stats.published} />
          <Figure label="Visibles en ligne" value={quality?.conforming ?? "—"} tone="good" />
          <Figure label="Brouillons" value={stats.drafts} />
          <Figure label="Programmés" value={stats.scheduled} />
        </dl>
        <h3 className="mt-5 text-base font-semibold text-neutral-950">Qualité des articles publiés</h3>
        {quality ? (
          <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Figure label="Non conformes" value={quality.blocked} tone={quality.blocked ? "warn" : "neutral"} />
            <Figure label="Texte trop court" value={quality.tooShort} tone={quality.tooShort ? "warn" : "neutral"} />
            <Figure label="Sans image" value={quality.missingImage} tone={quality.missingImage ? "warn" : "neutral"} />
            <Figure label="Image de repli" value={quality.fallbackImage + quality.stockImage} />
          </dl>
        ) : <p className="mt-2 text-sm text-neutral-600">Contrôle indisponible : worker à mettre à jour.</p>}
        {stats.upcoming.length ? (
          <>
            <h3 className="mt-5 text-base font-semibold text-neutral-950">Programmés</h3>
            <ul className="mt-2 divide-y divide-neutral-200 text-sm">
              {stats.upcoming.map((article) => (
                <li key={article.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:justify-between">
                  <span className="min-w-0 break-words"><strong>{article.title}</strong> · {article.category}</span>
                  <time className="shrink-0 text-neutral-600" dateTime={article.scheduled_at ?? undefined}>{article.scheduled_at ? formatAdminDate(article.scheduled_at) : "Date à définir"}</time>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </div>
  );

  const toolsTab = (
    <div className="space-y-4">
      <PipelineControlPanel />
      <details className="rounded-xl border border-[var(--bn-line)] bg-white p-4">
        <summary className="min-h-11 cursor-pointer text-sm font-semibold">Réparation avancée des articles</summary>
        <RepairArticlesPanel />
      </details>
      <section aria-labelledby="shortcuts-title">
        <h3 id="shortcuts-title" className="mb-3 text-base font-semibold text-neutral-950">Raccourcis</h3>
        <AdminShortcuts />
      </section>
    </div>
  );

  return (
    <>
      <AdminHeader
        title="Accueil"
        description="L’essentiel du jour, ce qui demande une action, puis le détail par onglet."
        action={
          <Link href="/admin/articles/new" className="touch-target inline-flex items-center rounded-lg bg-[var(--bn-navy)] px-4 py-3 text-sm font-semibold text-white">
            Nouvel article
          </Link>
        }
      />

      <section className="min-w-0 rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5" aria-labelledby="today-title">
        <h2 id="today-title" className="text-lg font-semibold text-neutral-950">Aujourd’hui</h2>
        <dl className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Figure label="Publications" value={`${dailyStatus.totalPublished} / ${dailyStatus.totalTarget}`} hint={`${progressPercent} % de l’objectif`} tone={progressPercent >= 100 ? "good" : "neutral"} />
          <Figure label="Rubriques en retard" value={late.length} hint={late.length ? late.join(", ") : "Aucune"} tone={late.length ? "warn" : "good"} />
          <Figure label="Brouillons en attente" value={stats.drafts} hint="Avant relecture" />
          <Figure label="Erreurs" value={stats.errors} hint="Articles à examiner" tone={stats.errors ? "warn" : "good"} />
        </dl>
        <div className="mt-3 h-2 w-full overflow-hidden rounded bg-[var(--bn-surface)]" role="progressbar" aria-label="Objectif éditorial du jour" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-[var(--bn-navy)]" style={{ width: `${progressPercent}%` }} />
        </div>
      </section>

      <EditorialTodo />

      <AdminTabs
        label="Détails"
        tabs={[
          { id: "redaction", label: "Rédaction", content: editorialTab },
          { id: "contenu", label: "Contenu", content: contentTab },
          { id: "audience", label: "Audience", content: <DashboardLiveKpis /> },
          { id: "outils", label: "Outils", content: toolsTab },
        ]}
      />

      <section className="mt-6 min-w-0 rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5" aria-labelledby="latest-title">
        <div className="flex items-center justify-between gap-3">
          <h2 id="latest-title" className="text-lg font-semibold text-neutral-950">Derniers articles</h2>
          <Link href="/admin/articles" className="touch-target inline-flex items-center text-sm font-semibold underline">Tous les articles</Link>
        </div>
        <ul className="mt-2 divide-y divide-neutral-200">
          {latestArticles.map((article) => (
            <li key={article.id} className="flex min-w-0 flex-col gap-2 py-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-neutral-500">{categoryLabels[article.category]} · {formatAdminDate(article.publishedAt ?? article.updatedAt)}</p>
                <h3 className="mt-0.5 break-words font-semibold leading-snug text-neutral-950">{article.title}</h3>
                <div className="mt-1"><StatusBadge article={article} /></div>
              </div>
              <div className="flex shrink-0 gap-2 text-sm font-semibold">
                <Link href={`/admin/articles/${article.id}/edit`} className="touch-target inline-flex min-h-11 items-center rounded-lg border border-[var(--bn-line)] px-3">Modifier</Link>
                {article.status === "published" ? <Link href={`/articles/${article.slug}`} target="_blank" className="touch-target inline-flex min-h-11 items-center rounded-lg border border-[var(--bn-line)] px-3">Voir</Link> : null}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
