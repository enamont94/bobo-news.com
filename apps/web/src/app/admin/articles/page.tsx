import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { ArticleFilters } from "@/components/admin/article-filters";
import { ArticlesBulkActions } from "@/components/admin/articles-bulk-actions";
import { ArticlesTable } from "@/components/admin/articles-table";
import { getArticleCompliance } from "@/lib/editorial-rules";
import { getAdminArticles, getSensitiveDrafts } from "@/services/articles.service";
import type { Article } from "@/lib/types";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin/articles");

export default async function AdminArticlesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string; conformity?: string }>;
}) {
  const filters = await searchParams;
  const articles = filters.conformity === "sensitive" ? await getSensitiveDrafts() : await getAdminArticles();
  const filteredArticles = filterArticles(articles, filters);

  return (
    <>
      <AdminHeader
        title="Articles"
        description="Tous les articles : recherchez, filtrez et agissez en un clic."
        action={
          <Link href="/admin/articles/new" className="touch-target inline-flex bg-neutral-950 px-4 py-3 text-sm font-semibold text-white">
            Nouvel article
          </Link>
        }
      />
      <div className="space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950">
          <span><strong>{filteredArticles.length}</strong> article(s) affiché(s) dans le catalogue admin.</span>
          {filters.conformity === "sensitive"
            ? <span className="text-xs text-blue-800">Brouillons sensibles des 7 derniers jours</span>
            : <Link href="/admin/articles?conformity=sensitive" className="inline-flex min-h-11 items-center font-semibold underline">Sujets sensibles à valider</Link>}
        </div>
        <ArticlesBulkActions />
        <ArticleFilters defaults={filters} />
        <ArticlesTable articles={filteredArticles} />
      </div>
    </>
  );
}

function filterArticles(articles: Article[], filters: { q?: string; category?: string; status?: string; conformity?: string }) {
  const query = filters.q?.trim().toLocaleLowerCase("fr-FR");

  return articles.filter((article) => {
    const compliance = getArticleCompliance(article);

    if (query) {
      const haystack = [article.title, article.excerpt, article.sourceName, article.slug, ...(article.tags ?? [])]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("fr-FR");
      if (!haystack.includes(query)) return false;
    }

    if (filters.category && article.category !== filters.category) return false;
    if (filters.status && article.status !== filters.status) return false;
    if (filters.conformity === "blocked" && compliance.isConform) return false;
    if (filters.conformity === "conform" && !compliance.isConform) return false;
    if (filters.conformity === "too-short" && !compliance.issues.includes("content_too_short")) return false;
    if (filters.conformity === "missing-image" && !compliance.issues.some((issue) => ["missing_image", "fallback_image", "stock_image", "invalid_image_kind"].includes(issue))) return false;

    if (filters.conformity === "sensitive" && article.sensitiveApproval !== "required") return false;

    return true;
  });
}
