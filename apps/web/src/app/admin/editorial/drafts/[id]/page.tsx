import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin/admin-header";
import { EditorialActionButton } from "@/components/admin/editorial-action-button";
import { ArticleImage } from "@/components/media/article-image";
import { normalizeCategory } from "@/lib/article-utils";
import { getDraftContentLength, hasUsableDraftImage, MIN_PUBLISHABLE_ARTICLE_CHARACTERS, getEditorialDraftById } from "@/services/editorial-admin.service";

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

  const contentLength = getDraftContentLength(draft);
  const lengthIsOk = contentLength >= MIN_PUBLISHABLE_ARTICLE_CHARACTERS;
  const sourcesPresent = Boolean(draft.sources?.length);
  const usableImage = hasUsableDraftImage(draft);
  const canPublish = (draft.quality_score ?? 0) >= 70 && lengthIsOk && sourcesPresent && usableImage && draft.status === "draft";
  const blockedReason = draft.publication_blocked_reason ?? getBlockedReason({ draft, contentLength, sourcesPresent, usableImage });
  const imageUrl = draft.image_url ?? "";
  const imageAlt = draft.image_alt ?? draft.title ?? "Illustration editoriale";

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

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
        <article className="border border-neutral-200 bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">
            <span>{draft.category ?? "Categorie inconnue"}</span>
            <span>Score {draft.quality_score ?? "-"}</span>
            <span>{draft.status ?? "draft"}</span>
            <span>Cluster {draft.cluster_id ?? "-"}</span>
            <span>Longueur {contentLength} caracteres</span>
          </div>

          <h1 className="mt-4 text-3xl font-semibold text-neutral-950">{draft.title ?? "Draft sans titre"}</h1>

          <div className="mt-4 flex flex-wrap gap-3">
            <StatusBadge tone={lengthIsOk ? "good" : "warn"} label={lengthIsOk ? "Longueur OK" : "Article trop court"} />
            <StatusBadge tone={draft.quality_score === 45 ? "warn" : "good"} label={draft.quality_score === 45 ? "Fallback extractif" : "LLM ou draft structure"} />
          </div>

          <dl className="mt-6 grid gap-4 text-sm text-neutral-600 md:grid-cols-3">
            <MetaCell label="Slug" value={draft.slug ?? "-"} />
            <MetaCell label="Cree le" value={formatDate(draft.created_at)} />
            <MetaCell label="Mis a jour" value={formatDate(draft.updated_at)} />
          </dl>

          <section className="mt-8 border border-neutral-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-neutral-950">Qualite editoriale</h2>
            <dl className="mt-4 grid gap-4 text-sm text-neutral-700 md:grid-cols-2">
              <MetaCell label="Longueur" value={`${contentLength} caracteres`} />
              <MetaCell label="Minimum requis" value="10 000 caracteres" />
              <MetaCell label="Statut longueur" value={lengthIsOk ? "OK" : "Trop court"} />
              <MetaCell label="Quality score" value={String(draft.quality_score ?? "-")} />
              <MetaCell label="Sources presentes" value={sourcesPresent ? "oui" : "non"} />
              <MetaCell label="Image presente" value={draft.image_url ? "oui" : "non"} />
              <MetaCell label="Image coherente" value={usableImage ? "a valider manuellement" : "non"} />
              <MetaCell label="Publication possible" value={canPublish ? "oui" : "non"} />
            </dl>
            {!canPublish ? (
              <p className="mt-4 border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {blockedReason}
              </p>
            ) : null}
          </section>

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

          <section className="mt-6 border border-neutral-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-neutral-950">Checklist avant publication</h2>
            <ul className="mt-4 space-y-3 text-sm text-neutral-700">
              <ChecklistItem checked={lengthIsOk} label="Article superieur a 10 000 caracteres" />
              <ChecklistItem checked={sourcesPresent} label="Sources presentes" />
              <ChecklistItem checked={usableImage} label="Image coherente" />
              <ChecklistItem checked={Boolean(draft.category)} label="Categorie correcte" />
              <ChecklistItem checked={(draft.quality_score ?? 0) !== 45} label="Pas de fallback extractif" />
              <ChecklistItem checked={Boolean(draft.title?.trim())} label="Titre clair" />
              <ChecklistItem checked={Boolean(draft.excerpt?.trim())} label="Extrait clair" />
              <ChecklistItem checked={Boolean(draft.published_at || draft.status === "draft")} label="Date de publication correcte" />
              <ChecklistItem checked={false} label="Pas d'information inventee - validation humaine requise" />
            </ul>
          </section>
        </article>

        <aside className="space-y-6">
          <section className="border border-neutral-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-neutral-950">Image de l&apos;article</h2>
            <div className="mt-4 overflow-hidden border border-neutral-200 bg-neutral-50">
              <ArticleImage
                src={draft.image_url}
                alt={imageAlt}
                category={normalizeCategory(draft.category)}
                imageKind={draft.image_kind}
                imageCredit={draft.image_credit}
                imageSource={draft.image_source}
                ratio="inline"
                id={draft.id ? String(draft.id) : draft.slug}
                slug={draft.slug ?? (draft.id ? String(draft.id) : undefined)}
                title={draft.title ?? imageAlt}
              />
              <div className="space-y-3 p-4 text-sm text-neutral-600">
                <Field label="image_kind" value={draft.image_kind ?? "fallback"} />
                <Field label="image_url" value={imageUrl || "Aucune image source : fallback editorial de categorie affiche"} mono />
                <Field label="image_alt" value={imageAlt} />
                <Field label="image_credit" value={draft.image_credit ?? "-"} />
                <Field label="image_source" value={draft.image_source ?? "-"} />
                <Field label="image_query" value={draft.image_query ?? "Aucune requete image"} />
                <Field label="image_prompt" value={draft.image_prompt ?? "Aucun prompt image"} />
              </div>
            </div>
            {draft.image_kind === "fallback" ? (
              <p className="mt-4 border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Image fallback : remplacez-la par une image RSS, licenciee, generee ou manuelle avant publication.
              </p>
            ) : null}
            <div className="mt-4 grid gap-3">
              <button type="button" className="border border-neutral-300 bg-neutral-50 px-4 py-2 text-sm font-semibold text-neutral-500" disabled>
                Remplacer l&apos;image
              </button>
              <button type="button" className="border border-neutral-300 bg-neutral-50 px-4 py-2 text-sm font-semibold text-neutral-500" disabled>
                Utiliser fallback categorie
              </button>
            </div>
          </section>

          <section className="border border-neutral-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-neutral-950">Actions</h2>
            <p className="mt-2 text-sm leading-6 text-neutral-600">
              Publication manuelle uniquement. Les drafts trop courts ou fallback restent non publiables.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {draft.id ? (
                <EditorialActionButton
                  endpoint="/api/admin/publish"
                  payload={{ id: String(draft.id) }}
                  idleLabel="Publier"
                  loadingLabel="Publication..."
                  variant="primary"
                  disabled={!canPublish}
                />
              ) : null}
              <Link href="/admin/editorial" className="border border-neutral-200 bg-white px-4 py-2 text-sm font-semibold text-neutral-950">
                Retour
              </Link>
            </div>
            {!canPublish ? <p className="mt-4 text-sm text-amber-800">{blockedReason}</p> : null}
          </section>
        </aside>
      </section>
    </>
  );
}

function getParagraphs(content?: string) {
  return (
    content
      ?.split(/\n{2,}/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean) ?? []
  );
}

function getBlockedReason({
  draft,
  contentLength,
  sourcesPresent,
  usableImage,
}: {
  draft: NonNullable<Awaited<ReturnType<typeof getEditorialDraftById>>["draft"]>;
  contentLength: number;
  sourcesPresent: boolean;
  usableImage: boolean;
}) {
  if ((draft.quality_score ?? 0) < 70) {
    return "Ce draft n'est pas publiable : il s'agit d'un fallback ou d'un contenu editorial insuffisant.";
  }

  if (contentLength < MIN_PUBLISHABLE_ARTICLE_CHARACTERS) {
    return `Article trop court : ${contentLength} caracteres. Minimum requis : 10 000 caracteres.`;
  }

  if (!sourcesPresent) {
    return "Sources absentes : publication bloquee.";
  }

  if (!usableImage) {
    return "Image article absente, fallback ou alt manquant : publication bloquee.";
  }

  return "Publication bloquee par controle editorial.";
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

function MetaCell({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="font-semibold text-neutral-950">{label}</dt>
      <dd className={`mt-1 break-all ${mono ? "font-mono text-xs" : ""}`}>{value}</dd>
    </div>
  );
}

function ChecklistItem({ checked, label }: { checked: boolean; label: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className={`mt-0.5 inline-flex h-5 w-5 items-center justify-center border text-xs font-bold ${checked ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-neutral-300 bg-neutral-50 text-neutral-500"}`}>
        {checked ? "✓" : "•"}
      </span>
      <span>{label}</span>
    </li>
  );
}

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">{label}</p>
      <p className={`mt-1 break-words ${mono ? "font-mono text-xs" : ""}`}>{value || "-"}</p>
    </div>
  );
}

function StatusBadge({ tone, label }: { tone: "good" | "warn"; label: string }) {
  return (
    <span className={`inline-flex border px-3 py-1 text-xs font-semibold ${tone === "good" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
      {label}
    </span>
  );
}
