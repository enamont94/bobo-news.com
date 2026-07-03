import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin/admin-header";
import { getEditorialDraftById } from "@/services/editorial-admin.service";

export const dynamic = "force-dynamic";

export default async function EditorialDraftPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { draft, errors } = await getEditorialDraftById(id);

  if (!draft) {
    if (errors.length) {
      return (
        <>
          <AdminHeader
            title="Previsualisation de draft"
            description="Lecture serveur d'un draft interne via la route admin securisee du Worker."
            action={
              <Link href="/admin/editorial" className="inline-flex border border-neutral-200 bg-white px-4 py-3 text-sm font-semibold text-neutral-950">
                Retour au cockpit editorial
              </Link>
            }
          />
          <section className="border border-red-200 bg-red-50 p-5 text-sm text-red-800" role="alert">
            {errors.join(" ")}
          </section>
        </>
      );
    }

    notFound();
  }

  return (
    <>
      <AdminHeader
        title="Previsualisation de draft"
        description="Lecture serveur d'un draft interne via la route admin securisee du Worker."
        action={
          <Link href="/admin/editorial" className="inline-flex border border-neutral-200 bg-white px-4 py-3 text-sm font-semibold text-neutral-950">
            Retour au cockpit editorial
          </Link>
        }
      />

      {errors.length ? (
        <section className="mb-6 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
          {errors.join(" ")}
        </section>
      ) : null}

      <section className="border border-neutral-200 bg-white p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">
          <span>{draft.category ?? "Categorie inconnue"}</span>
          <span>Score {draft.quality_score ?? "-"}</span>
          <span>{draft.status ?? "draft"}</span>
          <span>Cluster {draft.cluster_id ?? "-"}</span>
        </div>

        <h1 className="mt-4 text-3xl font-semibold text-neutral-950">{draft.title ?? "Draft sans titre"}</h1>

        <dl className="mt-6 grid gap-4 text-sm text-neutral-600 md:grid-cols-3">
          <div>
            <dt className="font-semibold text-neutral-950">Slug</dt>
            <dd className="mt-1 break-all">{draft.slug ?? "-"}</dd>
          </div>
          <div>
            <dt className="font-semibold text-neutral-950">Cree le</dt>
            <dd className="mt-1">{formatDate(draft.created_at)}</dd>
          </div>
          <div>
            <dt className="font-semibold text-neutral-950">Mis a jour</dt>
            <dd className="mt-1">{formatDate(draft.updated_at)}</dd>
          </div>
        </dl>

        <section className="mt-8 border border-neutral-200 bg-neutral-50 p-5">
          <h2 className="text-lg font-semibold text-neutral-950">Extrait</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-neutral-700">{draft.excerpt ?? "Aucun extrait disponible."}</p>
        </section>

        <section className="mt-6 border border-neutral-200 p-5">
          <h2 className="text-lg font-semibold text-neutral-950">Contenu</h2>
          <div className="mt-3 space-y-4 text-sm leading-7 text-neutral-700">
            {getParagraphs(draft.content).length ? (
              getParagraphs(draft.content).map((paragraph, index) => <p key={`${draft.id ?? "draft"}-${index}`}>{paragraph}</p>)
            ) : (
              <p>Aucun contenu disponible.</p>
            )}
          </div>
        </section>
      </section>
    </>
  );
}

function getParagraphs(content?: string) {
  return content
    ?.split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean) ?? [];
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
