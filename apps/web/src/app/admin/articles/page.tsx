import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { ArticleFilters } from "@/components/admin/article-filters";
import { ArticlesTable } from "@/components/admin/articles-table";
import { getAdminArticles } from "@/services/articles.service";

export default async function AdminArticlesPage() {
  const articles = await getAdminArticles();

  return (
    <>
      <AdminHeader
        title="Articles"
        description="Liste éditoriale mockée avec filtres préparés pour la future base de données."
        action={
          <Link href="/admin/articles/new" className="touch-target inline-flex bg-neutral-950 px-4 py-3 text-sm font-semibold text-white">
            Nouvel article
          </Link>
        }
      />
      <div className="space-y-4 sm:space-y-5">
        <ArticleFilters />
        <ArticlesTable articles={articles} />
      </div>
    </>
  );
}
