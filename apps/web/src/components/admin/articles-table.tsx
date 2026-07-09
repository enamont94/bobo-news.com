import { AlertTriangle, ImageOff } from "lucide-react";
import { AdminArticleActions } from "@/components/admin/admin-article-actions";
import { StatusBadge } from "@/components/admin/status-badge";
import { categoryLabels, formatAdminDate } from "@/lib/admin";
import {
  MIN_PUBLISHED_ARTICLE_CHARACTERS,
  getArticleContentLength,
  getArticlePublicationIssues,
} from "@/lib/editorial-rules";
import type { Article } from "@/lib/types";

export function ArticlesTable({ articles }: { articles: Article[] }) {
  return (
    <div className="overflow-hidden border border-neutral-200 bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-[1040px] w-full border-collapse text-left text-sm">
          <thead className="bg-neutral-100 text-xs font-semibold text-neutral-600">
            <tr>
              <th className="px-4 py-3">Titre</th>
              <th className="px-4 py-3">Categorie</th>
              <th className="px-4 py-3">Statut et conformite</th>
              <th className="px-4 py-3">Publication</th>
              <th className="px-4 py-3">Longueur</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3 text-right">Actions rapides</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {articles.map((article) => {
              const contentLength = getArticleContentLength(article.content);
              const isTooShort = contentLength < MIN_PUBLISHED_ARTICLE_CHARACTERS;
              const issues = getArticlePublicationIssues(article);
              const missingImage = issues.includes("missing-image");

              return (
                <tr key={`${article.sourceTable ?? "article"}-${article.id}`} className="align-top">
                  <td className="max-w-sm px-4 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-neutral-950">{article.title}</p>
                      {isTooShort ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                          title={`Article trop court : ${contentLength} / ${MIN_PUBLISHED_ARTICLE_CHARACTERS} caracteres minimum.`}
                        >
                          <AlertTriangle className="h-3 w-3" /> Trop court
                        </span>
                      ) : null}
                      {missingImage ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-orange-300 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-800"
                          title="Image manquante ou fallback editorial."
                        >
                          <ImageOff className="h-3 w-3" /> Image
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-neutral-600">{article.excerpt}</p>
                  </td>
                  <td className="px-4 py-4 font-medium text-neutral-700">{categoryLabels[article.category]}</td>
                  <td className="px-4 py-4">
                    <StatusBadge article={article} detailed />
                  </td>
                  <td className="px-4 py-4 text-neutral-600">{formatAdminDate(article.publishedAt ?? article.updatedAt)}</td>
                  <td className="px-4 py-4 text-neutral-600">
                    <span className={isTooShort ? "font-semibold text-amber-700" : "text-neutral-700"}>
                      {contentLength.toLocaleString("fr-FR")}
                    </span>
                    <span className="text-neutral-400"> / {MIN_PUBLISHED_ARTICLE_CHARACTERS.toLocaleString("fr-FR")}</span>
                  </td>
                  <td className="px-4 py-4">
                    <span className="font-semibold text-neutral-950">{article.score ?? "-"}</span>
                    <span className="text-neutral-500">/100</span>
                  </td>
                  <td className="px-4 py-4 text-neutral-600">{article.sourceName ?? article.sourceTable ?? "Bobo News"}</td>
                  <td className="px-4 py-4">
                    <div className="flex justify-end">
                      <AdminArticleActions article={article} compact />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
