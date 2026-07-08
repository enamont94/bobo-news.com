import type { Article, ArticleStatus } from "@/lib/types";
import { adminStatusLabels } from "@/lib/admin";

const REAL_IMAGE_KINDS = ["source", "opengraph", "wikimedia", "pexels", "unsplash", "google_custom", "bing"];

export function StatusBadge({ status, article }: { status?: ArticleStatus; article?: Article }) {
  const currentStatus = article ? article.status : status || "draft";

  if (article && currentStatus === "published") {
    const contentLength = (article.content ?? "").trim().length;
    const hasImage = Boolean(article.imageUrl && article.imageUrl.trim() !== "");
    const imageKind = article.imageKind;
    const isImageConform = hasImage && imageKind && REAL_IMAGE_KINDS.includes(imageKind);

    const isConforming = contentLength >= 10000 && hasImage && isImageConform;

    if (!isConforming) {
      const reasons: string[] = [];
      if (contentLength < 10000) reasons.push("Bloqué contenu court");
      if (!hasImage) reasons.push("Bloqué image manquante");
      else if (imageKind === "stock") reasons.push("Bloqué image stock");
      else if (imageKind === "fallback") reasons.push("Bloqué image fallback");
      else if (!isImageConform) reasons.push("Image non conforme");

      return (
        <span className="inline-flex flex-col gap-1 items-start">
          <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-800">
            Publié en base, mais bloqué public ⚠️
          </span>
          {reasons.map((r, i) => (
            <span key={i} className="inline-flex rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
              ⚠️ {r}
            </span>
          ))}
        </span>
      );
    } else {
      return (
        <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
          Publié public ✅
        </span>
      );
    }
  }

  const statusClassName: Record<ArticleStatus, string> = {
    draft: "border-neutral-300 bg-neutral-100 text-neutral-700",
    scheduled: "border-blue-200 bg-blue-50 text-blue-800",
    published: "border-emerald-200 bg-emerald-50 text-emerald-800",
    archived: "border-neutral-300 bg-white text-neutral-500",
  };

  return (
    <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${statusClassName[currentStatus]}`}>
      {adminStatusLabels[currentStatus]}
    </span>
  );
}
