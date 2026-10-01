import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { StatCard } from "@/components/admin/stat-card";
import { callWorker } from "@/lib/server/worker-api";
import { QualityRecheckButton } from "./quality-recheck-button";

export const dynamic = "force-dynamic";

type QualityItem = {
  id: string | number;
  source_table?: "articles" | "article_drafts";
  title?: string;
  slug?: string;
  status?: string;
  editorial_qa_status?: "publish_allowed" | "automatic_correction_required" | "human_review_required" | null;
  editorial_qa_reasons_json?: string | string[] | null;
  image_url?: string | null;
  image_kind?: string | null;
  source_url?: string | null;
  source_name?: string | null;
  publication_blocked_reason?: string | null;
};

type QualityResponse = { articles?: QualityItem[]; items?: QualityItem[]; ok?: boolean; error?: string };

function reasonsFor(item: QualityItem) {
  try {
    const reasons = typeof item.editorial_qa_reasons_json === "string"
      ? JSON.parse(item.editorial_qa_reasons_json) as unknown
      : item.editorial_qa_reasons_json;
    if (Array.isArray(reasons)) return reasons.map(String);
  } catch { /* Une ancienne valeur non JSON reste visible ci-dessous. */ }
  return [item.publication_blocked_reason || item.editorial_qa_reasons_json].filter(Boolean).map(String);
}

function verdict(item: QualityItem) {
  if (item.editorial_qa_status === "publish_allowed") return "Prêt à publier";
  if (item.editorial_qa_status === "automatic_correction_required") return "Correction nécessaire";
  return "Validation humaine";
}

export default async function QualityPage() {
  const response = await callWorker<QualityResponse>("/admin/editorial/quality?limit=100");
  const items = response.ok ? (response.data?.articles ?? response.data?.items ?? []) : [];
  const ready = items.filter((item) => item.editorial_qa_status === "publish_allowed").length;
  const corrections = items.filter((item) => item.editorial_qa_status === "automatic_correction_required").length;
  const review = items.length - ready - corrections;
  const photos = items.filter((item) => !item.image_url || ["fallback", "stock"].includes(item.image_kind ?? "")).length;
  const sources = items.filter((item) => reasonsFor(item).some((reason) => /source|fact|claim|evidence|contradic/i.test(reason))).length;
  const errors = items.filter((item) => reasonsFor(item).some((reason) => /generation|error|failed/i.test(reason))).length;

  return <>
    <AdminHeader title="Contrôle qualité" description="Décisions et raisons enregistrées avant publication. Les anciennes publications restent visibles pour audit et correction manuelle." />
    {!response.ok ? <p role="alert" className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">{response.message ?? "Le contrôle qualité du Worker est indisponible."}</p> : null}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Synthèse qualité">
      <StatCard label="Prêts à publier" value={ready} detail="Contrôle enregistré favorable" />
      <StatCard label="Corrections nécessaires" value={corrections} detail="Réparer puis relancer le contrôle" />
      <StatCard label="Validation humaine" value={review} detail="Publication bloquée" />
      <StatCard label="Photographies à examiner" value={photos} detail="Absentes ou génériques" />
      <StatCard label="Sources à vérifier" value={sources} detail="Signalées par le contrôle" />
      <StatCard label="Erreurs de génération" value={errors} detail="Signalées par le contrôle" />
    </section>
    <div className="my-6 flex flex-wrap gap-2 text-sm font-semibold">
      <Link href="/admin/media" className="min-h-10 border border-neutral-300 px-3 py-2 hover:bg-white">Remplacer une photographie</Link>
      <Link href="/admin/articles" className="min-h-10 border border-neutral-300 px-3 py-2 hover:bg-white">Corriger un article</Link>
      <Link href="/admin/editorial" className="min-h-10 border border-neutral-300 px-3 py-2 hover:bg-white">Voir les brouillons</Link>
    </div>
    <section className="border border-neutral-200 bg-white" aria-label="Articles contrôlés">
      <div className="border-b border-neutral-200 p-4"><h2 className="text-lg font-semibold">Articles contrôlés</h2><p className="text-xs text-neutral-600">{items.length} résultats récents. Une absence de décision impose une revue humaine.</p></div>
      {items.length ? <ul className="divide-y divide-neutral-200">{items.map((item) => <li key={`${item.source_table ?? "article"}-${item.id}`} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><strong className="text-sm text-neutral-950">{item.title || "Sans titre"}</strong><span className="border border-neutral-300 px-2 py-0.5 text-xs">{verdict(item)}</span><span className="text-xs text-neutral-500">{item.status}</span></div>
          <p className="mt-1 break-words text-xs text-neutral-600">{reasonsFor(item).join(" · ") || "Aucune anomalie enregistrée."}</p>
          {!item.image_url ? <p className="mt-1 text-xs text-amber-800">Aucune photographie : publication possible seulement si les autres contrôles sont satisfaits.</p> : null}
        </div>
        <div className="flex flex-wrap items-start gap-2 text-xs font-semibold">
          <QualityRecheckButton id={item.id} sourceTable={item.source_table ?? "articles"} />
          <Link href={item.source_table === "article_drafts" ? `/admin/editorial/drafts/${encodeURIComponent(String(item.id))}` : `/admin/articles/${encodeURIComponent(String(item.id))}/edit`} className="min-h-10 border border-neutral-300 px-3 py-2.5">{item.source_table === "article_drafts" ? "Examiner" : "Corriger"}</Link>
        </div>
      </li>)}</ul> : <p className="p-5 text-sm text-neutral-600">Aucun rapport disponible.</p>}
    </section>
  </>;
}
