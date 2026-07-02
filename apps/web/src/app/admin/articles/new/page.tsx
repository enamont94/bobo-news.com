import { AdminHeader } from "@/components/admin/admin-header";
import { ArticleForm } from "@/components/admin/article-form";

export default function NewAdminArticlePage() {
  return (
    <>
      <AdminHeader title="Nouvel article" description="Création mockée d'un article éditorial prêt pour le workflow futur." />
      <ArticleForm mode="create" />
    </>
  );
}
