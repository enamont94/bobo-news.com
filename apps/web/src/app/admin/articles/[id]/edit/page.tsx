import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin/admin-header";
import { ArticleForm } from "@/components/admin/article-form";
import { ArticleSharePanel } from "@/components/admin/article-share-panel";
import { getCategoryLabel } from "@/config/categories";
import { getAdminArticleById } from "@/lib/admin";
import { getArticleSeoOverride } from "@/services/article-seo.service";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin/articles/x/edit");

export default async function EditAdminArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const article = await getAdminArticleById(id);

  if (!article) {
    notFound();
  }

  return (
    <>
      <AdminHeader title="Modifier l'article" description="Modifiez le texte, la photo ou le partage, puis enregistrez." />
      <ArticleForm mode="edit" article={article} />
      <ArticleSharePanel
        slug={article.slug}
        title={article.title}
        excerpt={article.excerpt}
        categoryLabel={getCategoryLabel(article.category)}
        imageUrl={article.imageUrl}
        initial={await getArticleSeoOverride(article.slug)}
      />
    </>
  );
}
