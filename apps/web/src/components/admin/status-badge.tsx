import type { Article, ArticleStatus } from "@/lib/types";
import { adminStatusLabels, formatAdminDate } from "@/lib/admin";
import { getArticleCompliance } from "@/lib/editorial-rules";

export function StatusBadge({ status, article, detailed = false }: { status?: ArticleStatus; article?: Article; detailed?: boolean }) {
  const currentStatus = article ? article.status : status || "draft";

  if (!article) {
    return <BaseStatusBadge status={currentStatus} />;
  }

  const compliance = getArticleCompliance(article);

  if (!detailed) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <BaseStatusBadge status={currentStatus} />
        <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${compliance.isConform ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>
          Public: {compliance.isConform ? "visible" : "bloque"}
        </span>
        {article.forcedPublication ? (
          <span className="inline-flex rounded-full border border-red-300 bg-red-50 px-2 py-1 text-xs font-semibold text-red-800">
            Publication forcee
          </span>
        ) : null}
      </span>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <BaseStatusBadge status={currentStatus} />
        <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${compliance.isConform ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>
          Public: {compliance.publicStatus === "visible" ? "visible" : "bloque"}
        </span>
        {article.forcedPublication ? (
          <span className="inline-flex rounded-full border border-red-300 bg-red-50 px-2 py-1 text-xs font-semibold text-red-800" title={article.forcedPublicationReason}>
            Publication forcee
          </span>
        ) : null}
      </div>
      <dl className="grid gap-1 text-xs text-neutral-600 sm:grid-cols-2">
        <Meta label="Raison" value={compliance.reasons.join(", ") || article.publicationBlockedReason || "Article conforme, pret a publier."} strong={!compliance.isConform} />
        <Meta label="Caracteres" value={compliance.contentLength.toLocaleString("fr-FR")} />
        <Meta label="Qualité" value={`${article.score ?? 0}/100`} strong={(article.score ?? 0) < 70} />
        <Meta label="Image" value={`${compliance.imageStatus}${article.imageKind ? ` (${article.imageKind})` : ""}`} strong={compliance.imageStatus !== "conforme"} />
        <Meta label="Date" value={formatAdminDate(article.publishedAt ?? article.updatedAt)} />
        <Meta label="Rédigé par" value={article.generationModel ?? article.sourceName ?? "n/a"} />
      </dl>
    </div>
  );
}

function BaseStatusBadge({ status }: { status: ArticleStatus }) {
  const statusClassName: Record<ArticleStatus, string> = {
    draft: "border-neutral-300 bg-neutral-100 text-neutral-700",
    scheduled: "border-blue-200 bg-blue-50 text-blue-800",
    published: "border-emerald-200 bg-emerald-50 text-emerald-800",
    archived: "border-neutral-300 bg-white text-neutral-500",
  };

  return (
    <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${statusClassName[status]}`}>
      Base: {adminStatusLabels[status]}
    </span>
  );
}

function Meta({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? "text-red-700" : undefined}>
      <dt className="inline font-semibold text-neutral-500">{label}: </dt>
      <dd className="inline">{value}</dd>
    </div>
  );
}
