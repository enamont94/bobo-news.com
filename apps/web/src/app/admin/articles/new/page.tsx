import { AdminHeader } from "@/components/admin/admin-header";
import { ArticleForm } from "@/components/admin/article-form";

export default function NewAdminArticlePage() {
  return (
    <>
      <AdminHeader title="Nouvel article" description="Rédigez l’article, ajoutez une photo, puis publiez-le." />
      <ArticleForm mode="create" />
    </>
  );
}
