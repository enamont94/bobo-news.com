import { AdminHeader } from "@/components/admin/admin-header";
import { ArticleForm } from "@/components/admin/article-form";

export default function NewAdminArticlePage() {
  return (
    <>
      <AdminHeader title="Nouvel article" description="Creation d'un article editorial pret pour le workflow futur." />
      <ArticleForm mode="create" />
    </>
  );
}
