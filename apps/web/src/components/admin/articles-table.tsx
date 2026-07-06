import Link from "next/link";
import { Archive, Eye, Pencil, RotateCcw, UploadCloud } from "lucide-react";
import { archiveArticleAction, draftArticleAction, publishArticleAction } from "@/app/admin/articles/actions";
import { StatusBadge } from "@/components/admin/status-badge";
import { categoryLabels, formatAdminDate } from "@/lib/admin";
import type { Article } from "@/lib/types";

export function ArticlesTable({ articles }: { articles: Article[] }) {
  return (
    <div className="overflow-hidden border border-neutral-200 bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-[920px] w-full border-collapse text-left text-sm">
          <thead className="bg-neutral-100 text-xs font-semibold text-neutral-600">
            <tr>
              <th className="px-4 py-3">Titre</th>
              <th className="px-4 py-3">Catégorie</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3">Publication</th>
              <th className="px-4 py-3">Longueur</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {articles.map((article) => (
              <tr key={article.id} className="align-top">
                <td className="max-w-sm px-4 py-4">
                  <p className="font-semibold text-neutral-950">{article.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-neutral-600">{article.excerpt}</p>
                </td>
                <td className="px-4 py-4 font-medium text-neutral-700">{categoryLabels[article.category]}</td>
                <td className="px-4 py-4">
                  <StatusBadge status={article.status} />
                </td>
                <td className="px-4 py-4 text-neutral-600">{formatAdminDate(article.publishedAt)}</td>
                <td className="px-4 py-4 text-neutral-600">
                  <span className={article.content.trim().length < 5000 ? "font-semibold text-amber-700" : "text-neutral-700"}>
                    {article.content.trim().length}
                  </span>
                </td>
                <td className="px-4 py-4">
                  <span className="font-semibold text-neutral-950">{article.score ?? "-"}</span>
                  <span className="text-neutral-500">/100</span>
                </td>
                <td className="px-4 py-4 text-neutral-600">{article.sourceName ?? "Bobo News"}</td>
                <td className="px-4 py-4">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <Link
                      href={`/admin/articles/${article.id}/edit`}
                      className="touch-target flex items-center justify-center border border-neutral-300 text-neutral-700 hover:border-neutral-950"
                      aria-label="Modifier"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <Link
                      href={`/articles/${article.slug}`}
                      className="touch-target flex items-center justify-center border border-neutral-300 text-neutral-700 hover:border-neutral-950"
                      aria-label="Prévisualiser"
                    >
                      <Eye className="h-4 w-4" />
                    </Link>
                    {article.status !== "published" ? (
                      <form action={publishArticleAction.bind(null, article.id)}>
                        <button className="touch-target flex items-center justify-center border border-neutral-300 text-neutral-700" aria-label="Publier">
                          <UploadCloud className="h-4 w-4" />
                        </button>
                      </form>
                    ) : (
                      <form action={draftArticleAction.bind(null, article.id)}>
                        <button className="touch-target flex items-center justify-center border border-neutral-300 text-neutral-700" aria-label="Repasser en brouillon">
                          <RotateCcw className="h-4 w-4" />
                        </button>
                      </form>
                    )}
                    {article.status !== "archived" ? (
                      <form action={archiveArticleAction.bind(null, article.id)}>
                        <button className="touch-target flex items-center justify-center border border-neutral-300 text-neutral-700" aria-label="Archiver">
                          <Archive className="h-4 w-4" />
                        </button>
                      </form>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
