import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { StatCard } from "@/components/admin/stat-card";
import { getEditorialPipelineData } from "@/services/editorial-admin.service";

export const dynamic = "force-dynamic";

export default async function EditorialAdminPage() {
  const data = await getEditorialPipelineData();

  return (
    <>
      <AdminHeader
        title="Pilotage editorial"
        description="Suivi interne des articles publies, des drafts et de l'etat du pipeline RSS sans generation ni publication automatique."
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
        <StatCard label="Drafts" value={data.drafts.filter((draft) => draft.status === "draft").length} detail="En attente de decision editoriale" />
        <StatCard label="Drafts LLM" value={data.publishableDrafts.length} detail="Score 70, non publies automatiquement" />
        <StatCard label="Fallbacks" value={data.fallbackDrafts.length} detail="Score 45, a regenerer manuellement" />
        <StatCard label="Clusters pending" value={data.pendingClusters.length} detail="Clusters ouverts ou en attente" />
        <StatCard label="Ingestion" value={formatStatus(data.statuses.ingest)} detail={formatStatusDetail(data.statuses.ingest)} />
        <StatCard label="Clustering" value={formatStatus(data.statuses.cluster)} detail={formatStatusDetail(data.statuses.cluster)} />
        <StatCard label="Publication" value={formatStatus(data.statuses.publish)} detail={formatStatusDetail(data.statuses.publish)} />
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <EditorialPanel title="Drafts LLM publiables" description="Drafts avec score 70. La publication reste manuelle.">
          {data.publishableDrafts.length ? (
            <div className="divide-y divide-neutral-200">
              {data.publishableDrafts.map((draft) => (
                <DraftRow key={String(draft.id ?? draft.slug ?? draft.title)} draft={draft} />
              ))}
            </div>
          ) : (
            <EmptyState message="Aucun draft LLM publiable pour le moment." />
          )}
        </EditorialPanel>

        <EditorialPanel title="Fallbacks a regenerer" description="Drafts fallback avec score 45, a reprendre avant toute publication.">
          {data.fallbackDrafts.length ? (
            <div className="divide-y divide-neutral-200">
              {data.fallbackDrafts.map((draft) => (
                <FallbackRow key={String(draft.id ?? draft.slug ?? draft.title)} draft={draft} />
              ))}
            </div>
          ) : (
            <EmptyState message="Aucun fallback a regenerer." />
          )}
        </EditorialPanel>
      </div>

      <EditorialPanel title="Articles publies" description="Articles actuellement exposes par l'API publique." className="mt-8">
        {data.articles.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-neutral-200 text-left text-sm">
              <thead>
                <tr className="text-xs uppercase text-neutral-500">
                  <th className="py-3 pr-4 font-semibold">Titre</th>
                  <th className="px-4 py-3 font-semibold">Categorie</th>
                  <th className="px-4 py-3 font-semibold">Publication</th>
                  <th className="py-3 pl-4 font-semibold">Lien</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {data.articles.map((article) => (
                  <tr key={String(article.id ?? article.slug ?? article.title)}>
                    <td className="max-w-lg py-4 pr-4 font-semibold text-neutral-950">{article.title ?? "Sans titre"}</td>
                    <td className="px-4 py-4 text-neutral-600">{article.category ?? "-"}</td>
                    <td className="px-4 py-4 text-neutral-600">{formatDate(article.published_at)}</td>
                    <td className="py-4 pl-4">
                      {article.slug ? (
                        <Link href={`/articles/${article.slug}`} className="font-semibold text-neutral-950 underline-offset-4 hover:underline">
                          Voir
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
        ) : (
          <EmptyState message="Aucun article publie retourne par l'API." />
        )}
      </EditorialPanel>
    </>
  );
}

function EditorialPanel({
  title,
  description,
  className,
  children,
}: {
  title: string;
  description: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`border border-neutral-200 bg-white p-5 ${className ?? ""}`}>
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-neutral-950">{title}</h2>
        <p className="mt-1 text-sm text-neutral-600">{description}</p>
      </div>
      {children}
    </section>
  );
}

function DraftRow({ draft }: { draft: { id?: string | number; title?: string; category?: string; status?: string; quality_score?: number; created_at?: string } }) {
  return (
    <article className="py-4">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-500">
        <span>{draft.category ?? "Categorie inconnue"}</span>
        <span>Score {draft.quality_score ?? "-"}</span>
        <span>{draft.status ?? "status inconnu"}</span>
      </div>
      <h3 className="mt-2 font-semibold text-neutral-950">{draft.title ?? "Draft sans titre"}</h3>
      <p className="mt-1 text-sm text-neutral-600">Cree le {formatDate(draft.created_at)}</p>
      <p className="mt-2 text-sm text-neutral-500">Voir draft #{String(draft.id ?? "-")}</p>
    </article>
  );
}

function FallbackRow({
  draft,
}: {
  draft: { id?: string | number; cluster_id?: string | number; title?: string; category?: string; status?: string; quality_score?: number };
}) {
  const clusterId = draft.cluster_id ? String(draft.cluster_id) : undefined;

  return (
    <article className="py-4">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-500">
        <span>{draft.category ?? "Categorie inconnue"}</span>
        <span>Score {draft.quality_score ?? "-"}</span>
        <span>Cluster {clusterId ?? "-"}</span>
      </div>
      <h3 className="mt-2 font-semibold text-neutral-950">{draft.title ?? "Fallback sans titre"}</h3>
      <p className="mt-2 font-mono text-xs text-neutral-500">{clusterId ? `/draft?cluster_id=${clusterId}&force=1` : "/draft?cluster_id=ID&force=1"}</p>
      <p className="mt-1 text-sm text-neutral-600">Action manuelle uniquement, avec token admin.</p>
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
    return "Statut non charge";
  }

  const details = Object.entries(status)
    .filter(([key]) => key !== "ok")
    .map(([key, value]) => `${key}: ${String(value)}`);

  return details.length ? details.join(" - ") : "Endpoint disponible";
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
