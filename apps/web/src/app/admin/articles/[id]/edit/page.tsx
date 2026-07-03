import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin/admin-header";
import { ArticleForm } from "@/components/admin/article-form";
import { getAdminArticleById } from "@/lib/admin";

export default async function EditAdminArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const article = await getAdminArticleById(id);

  if (!article) {
    notFound();
  }

  return (
    <>
      <AdminHeader title="Modifier l'article" description="Formulaire prérempli depuis les données mockées du back-office." />
      <ArticleForm mode="edit" article={article} />
    </>
  );
}
