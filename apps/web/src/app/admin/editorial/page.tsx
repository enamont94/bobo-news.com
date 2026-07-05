import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { EditorialActionButton } from "@/components/admin/editorial-action-button";
import { StatCard } from "@/components/admin/stat-card";
import { categories } from "@/data/mock-categories";
import type { WorkerArticle, WorkerCluster, WorkerDraft, WorkerStatus } from "@/services/editorial-admin.service";
import { getEditorialPipelineData } from "@/services/editorial-admin.service";

export const dynamic = "force-dynamic";

export default async function EditorialAdminPage() {
  const data = await getEditorialPipelineData();

  return (
    <>
      <AdminHeader
        title="Cockpit editorial"
        description="Voir les articles exposes, previsualiser les drafts, publier les contenus LLM validables et relancer un fallback de maniere unitaire via des appels serveur securises."
      />

      {data.errors.length ? (
        <section className="mb-6 border border-amber-200 bg-amber-50 p-4" role="status">
          <h2 className="text-sm font-semibold text-amber-950">Donnees partielles</h2>
          <ul className="mt-2 space-y-1 text-sm text-amber-900">
            {data.errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Articles publies" value={data.articles.length} detail="Disponibles sur le site public" />
        <StatCard label="Drafts LLM publiables" value={data.publishableDrafts.length} detail="Score 70, publication manuelle" />
        <StatCard label="Fallbacks a regenerer" value={data.fallbackDrafts.length} detail="Score 45, regeneration unitaire" />
        <StatCard label="Clusters ouverts" value={data.pendingClusters.length} detail="Suivi de pipeline en attente" />
      </section>

      <EditorialPanel
        title="Objectifs du jour"
        description="Vise 5 articles publiables par catégorie sans publication automatique. Le bouton ci-dessous demande un seul nouveau draft par catégorie."
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {buildDailyTargets(data).map((entry) => (
            <article key={entry.slug} className="border border-neutral-200 bg-neutral-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-neutral-950">{entry.label}</h3>
                  <p className="mt-1 text-sm text-neutral-600">Publié aujourd&apos;hui : {entry.publishedToday}/5</p>
                </div>
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">
                  {entry.missing} à produire
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <MiniStat label="Drafts prêts" value={String(entry.readyDrafts)} />
                <MiniStat label="Fallbacks" value={String(entry.fallbacks)} />
                <MiniStat label="Clusters" value={String(entry.clustersAvailable)} />
                <MiniStat label="Manque" value={String(entry.missing)} />
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="text-xs leading-5 text-neutral-500">Objectif cible : 5 articles publiables par jour.</p>
                <EditorialActionButton
                  endpoint="/api/admin/generate-draft"
                  payload={{ category: entry.label, limit: 1 }}
                  idleLabel="Générer 1 draft"
                  loadingLabel="Generation..."
                  disabled={!entry.canGenerate}
                />
              </div>
            </article>
          ))}
        </div>
      </EditorialPanel>

      <div className="mt-8 grid gap-6 2xl:grid-cols-2">
        <EditorialPanel
          title="Articles publies"
          description="Inventaire des articles actuellement retournes par l'API publique."
        >
          {data.articles.length ? <PublishedArticlesTable articles={data.articles} /> : <EmptyState message="Aucun article publie retourne par l'API." />}
        </EditorialPanel>

        <EditorialPanel
          title="Etat du pipeline"
          description="Sante des endpoints internes et clusters restant a traiter."
        >
          <PipelinePanel statuses={data.statuses} pendingClusters={data.pendingClusters} />
        </EditorialPanel>
      </div>

      <div className="mt-6 grid gap-6 2xl:grid-cols-2">
        <EditorialPanel
          title="Drafts LLM publiables"
          description="Drafts en statut draft avec un quality score de 70. Chaque publication reste volontaire et unitaire."
        >
          {data.publishableDrafts.length ? (
            <div className="divide-y divide-neutral-200">
              {data.publishableDrafts.map((draft) => (
                <PublishableDraftRow key={String(draft.id ?? draft.slug ?? draft.title)} draft={draft} />
              ))}
            </div>
          ) : (
            <EmptyState message="Aucun draft LLM publiable pour le moment." />
          )}
        </EditorialPanel>

        <EditorialPanel
          title="Fallbacks a regenerer"
          description="Drafts fallback avec quality score 45. La relance LLM passe uniquement par une route serveur Next.js securisee."
        >
          {data.fallbackDrafts.length ? (
            <div className="divide-y divide-neutral-200">
              {data.fallbackDrafts.map((draft) => (
                <FallbackDraftRow key={String(draft.id ?? draft.slug ?? draft.title)} draft={draft} />
              ))}
            </div>
          ) : (
            <EmptyState message="Aucun fallback a regenerer." />
          )}
        </EditorialPanel>
      </div>
    </>
  );
}

function buildDailyTargets(data: Awaited<ReturnType<typeof getEditorialPipelineData>>) {
  const publishedTodayByCategory = countPublishedTodayByCategory(data.articles);
  const readyDraftsByCategory = countDraftsByCategory(data.publishableDrafts);
  const fallbackDraftsByCategory = countDraftsByCategory(data.fallbackDrafts);
  const clustersByCategory = countClustersByCategory(data.clusters);

  return categories.map((category) => {
    const publishedToday = publishedTodayByCategory[category.slug] ?? 0;
    const readyDrafts = readyDraftsByCategory[category.label] ?? 0;
    const fallbacks = fallbackDraftsByCategory[category.label] ?? 0;
    const clustersAvailable = clustersByCategory[category.label] ?? 0;
    const missing = Math.max(0, 5 - publishedToday - readyDrafts);

    return {
      slug: category.slug,
      label: category.label,
      publishedToday,
      readyDrafts,
      fallbacks,
      clustersAvailable,
      missing,
      canGenerate: clustersAvailable > 0 && missing > 0,
    };
  });
}

function countPublishedTodayByCategory(articles: WorkerArticle[]) {
  const todayKey = getParisDateKey(new Date());

  return articles.reduce<Record<string, number>>((accumulator, article) => {
    const category = normalizeCategoryLabel(article.category);
    const publishedAt = article.published_at ? getParisDateKey(new Date(article.published_at.includes("T") ? article.published_at : article.published_at.replace(" ", "T"))) : null;

    if (publishedAt === todayKey) {
      accumulator[category] = (accumulator[category] ?? 0) + 1;
    }

    return accumulator;
  }, {});
}

function countDraftsByCategory(drafts: WorkerDraft[]) {
  return drafts.reduce<Record<string, number>>((accumulator, draft) => {
    const category = normalizeCategoryLabel(draft.category);
    accumulator[category] = (accumulator[category] ?? 0) + 1;
    return accumulator;
  }, {});
}

function countClustersByCategory(clusters: WorkerCluster[]) {
  return clusters.reduce<Record<string, number>>((accumulator, cluster) => {
    const category = normalizeCategoryLabel(cluster.category);
    accumulator[category] = (accumulator[category] ?? 0) + 1;
    return accumulator;
  }, {});
}

function normalizeCategoryLabel(category?: string) {
  return category ? category.charAt(0).toUpperCase() + category.slice(1).toLowerCase() : "Inconnu";
}

function getParisDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-neutral-200 bg-white p-3">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">{label}</p>
      <p className="mt-1 text-base font-semibold text-neutral-950">{value}</p>
    </div>
  );
}

function EditorialPanel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-neutral-200 bg-white p-5">
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-neutral-950">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-neutral-600">{description}</p>
      </div>
      {children}
    </section>
  );
}

function PublishedArticlesTable({ articles }: { articles: WorkerArticle[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-neutral-200 text-left text-sm">
        <thead>
          <tr className="text-xs uppercase text-neutral-500">
            <th className="py-3 pr-4 font-semibold">Titre</th>
            <th className="px-4 py-3 font-semibold">Categorie</th>
            <th className="px-4 py-3 font-semibold">Slug</th>
            <th className="px-4 py-3 font-semibold">Publication</th>
            <th className="px-4 py-3 font-semibold">Score</th>
            <th className="py-3 pl-4 font-semibold">Article</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {articles.map((article) => (
            <tr key={String(article.id ?? article.slug ?? article.title)}>
              <td className="max-w-lg py-4 pr-4 font-semibold text-neutral-950">{article.title ?? "Sans titre"}</td>
              <td className="px-4 py-4 text-neutral-600">{article.category ?? "-"}</td>
              <td className="max-w-[180px] truncate px-4 py-4 text-neutral-600">{article.slug ?? "-"}</td>
              <td className="px-4 py-4 text-neutral-600">{formatDate(article.published_at)}</td>
              <td className="px-4 py-4 text-neutral-600">{article.quality_score ?? "-"}</td>
              <td className="py-4 pl-4">
                {article.slug ? (
                  <Link href={`/articles/${article.slug}`} className="font-semibold text-neutral-950 underline-offset-4 hover:underline">
                    Voir l&apos;article
                  </Link>
                ) : (
                  <span className="text-neutral-500">Indisponible</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PipelinePanel({
  statuses,
  pendingClusters,
}: {
  statuses: {
    ingest?: WorkerStatus;
    cluster?: WorkerStatus;
    draft?: WorkerStatus;
    publish?: WorkerStatus;
  };
  pendingClusters: WorkerCluster[];
}) {
  const statusEntries = [
    { label: "Ingestion", value: statuses.ingest },
    { label: "Clustering", value: statuses.cluster },
    { label: "Draft", value: statuses.draft },
    { label: "Publication", value: statuses.publish },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {statusEntries.map((entry) => (
          <article key={entry.label} className="border border-neutral-200 bg-neutral-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-neutral-950">{entry.label}</h3>
              <span className={`text-xs font-semibold uppercase ${entry.value?.ok === false ? "text-red-700" : "text-emerald-700"}`}>
                {formatStatus(entry.value)}
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-neutral-600">{formatStatusDetail(entry.value)}</p>
          </article>
        ))}
      </div>

      <section className="border border-neutral-200 p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold text-neutral-950">Clusters en attente</h3>
          <span className="text-sm text-neutral-500">{pendingClusters.length}</span>
        </div>
        {pendingClusters.length ? (
          <div className="mt-4 divide-y divide-neutral-200">
            {pendingClusters.slice(0, 8).map((cluster) => (
              <div key={String(cluster.id ?? cluster.title)} className="py-3 text-sm">
                <p className="font-semibold text-neutral-950">{cluster.title ?? `Cluster ${cluster.id ?? "-"}`}</p>
                <p className="mt-1 text-neutral-600">
                  {cluster.category ?? "Categorie inconnue"} · {String(cluster.status ?? "open")} · {formatDate(cluster.created_at)}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-neutral-600">Aucun cluster en attente detecte.</p>
        )}
      </section>
    </div>
  );
}

function PublishableDraftRow({ draft }: { draft: WorkerDraft }) {
  const contentLength = (draft.content ?? "").trim().length;
  const canPublish = Boolean((draft.id || draft.slug) && (draft.quality_score ?? 0) >= 70 && contentLength >= 2000);
  const previewHref = draft.id ? `/admin/editorial/drafts/${draft.id}` : undefined;

  return (
    <article className="space-y-4 py-4">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-500">
        <span>{draft.category ?? "Categorie inconnue"}</span>
        <span>Cluster {draft.cluster_id ?? "-"}</span>
        <span>Score {draft.quality_score ?? "-"}</span>
        <span>{draft.status ?? "draft"}</span>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-neutral-950">{draft.title ?? "Draft sans titre"}</h3>
        <p className="mt-1 text-sm text-neutral-600">Cree le {formatDate(draft.created_at)}</p>
      </div>

      <p className="text-sm leading-6 text-neutral-700">{draft.excerpt ?? "Aucun extrait disponible."}</p>
      <p className="text-xs uppercase tracking-[0.08em] text-neutral-500">
        Longueur {contentLength} caracteres
      </p>

      <div className="flex flex-wrap items-start gap-3">
        {previewHref ? (
          <Link href={previewHref} className="inline-flex border border-neutral-200 bg-white px-3 py-2 text-sm font-semibold text-neutral-950">
            Previsualiser
          </Link>
        ) : (
          <span className="inline-flex border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-500">Previsualisation indisponible</span>
        )}

        <EditorialActionButton
          endpoint="/api/admin/publish"
          payload={{
            ...(draft.id ? { id: String(draft.id) } : {}),
            ...(draft.slug ? { slug: draft.slug } : {}),
          }}
          idleLabel="Publier"
          loadingLabel="Publication..."
          variant="primary"
          disabled={!canPublish}
        />
      </div>
    </article>
  );
}

function FallbackDraftRow({ draft }: { draft: WorkerDraft }) {
  const clusterId = draft.cluster_id ? String(draft.cluster_id) : undefined;
  const contentLength = (draft.content ?? "").trim().length;

  return (
    <article className="space-y-4 py-4">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-500">
        <span>{draft.category ?? "Categorie inconnue"}</span>
        <span>Cluster {clusterId ?? "-"}</span>
        <span>Score {draft.quality_score ?? "-"}</span>
        <span>{draft.status ?? "draft"}</span>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-neutral-950">{draft.title ?? "Fallback sans titre"}</h3>
        <p className="mt-1 text-sm text-neutral-600">Raison : fallback extractif.</p>
      </div>

      <p className="text-sm leading-6 text-neutral-700">{draft.excerpt ?? "Aucun extrait disponible."}</p>
      <p className="text-xs uppercase tracking-[0.08em] text-neutral-500">Longueur {contentLength} caracteres</p>

      <div className="flex flex-wrap items-start gap-3">
        {draft.id ? (
          <Link href={`/admin/editorial/drafts/${draft.id}`} className="inline-flex border border-neutral-200 bg-white px-3 py-2 text-sm font-semibold text-neutral-950">
            Previsualiser
          </Link>
        ) : null}

        <EditorialActionButton
          endpoint="/api/admin/regenerate-draft"
          payload={clusterId ? { clusterId } : { clusterId: "" }}
          idleLabel="Regenerer avec LLM"
          loadingLabel="Regeneration..."
          disabled={!clusterId}
        />
      </div>
    </article>
  );
}

function EmptyState({ message }: { message: string }) {
  return <p className="border border-dashed border-neutral-300 bg-neutral-50 p-5 text-sm text-neutral-600">{message}</p>;
}

function formatStatus(status?: Record<string, unknown>) {
  if (!status) {
    return "Indisponible";
  }

  return status.ok === false ? "Erreur" : "OK";
}

function formatStatusDetail(status?: Record<string, unknown>) {
  if (!status) {
    return "Statut non charge.";
  }

  const details = Object.entries(status)
    .filter(([key]) => key !== "ok")
    .map(([key, value]) => `${key}: ${String(value)}`);

  return details.length ? details.join(" - ") : "Endpoint disponible.";
}

function formatDate(value?: string) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value.includes("T") ? value : value.replace(" ", "T")));
}
