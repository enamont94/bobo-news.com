import type { ArticleStatus } from "@/lib/types";
import { adminStatusLabels } from "@/lib/admin";

const statusClassName: Record<ArticleStatus, string> = {
  draft: "border-neutral-300 bg-neutral-100 text-neutral-700",
  scheduled: "border-blue-200 bg-blue-50 text-blue-800",
  published: "border-emerald-200 bg-emerald-50 text-emerald-800",
  archived: "border-neutral-300 bg-white text-neutral-500",
};

export function StatusBadge({ status }: { status: ArticleStatus }) {
  return (
    <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${statusClassName[status]}`}>
      {adminStatusLabels[status]}
    </span>
  );
}
