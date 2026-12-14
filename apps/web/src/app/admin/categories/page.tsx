import { AdminHeader } from "@/components/admin/admin-header";
import { CategoriesDashboard } from "@/components/admin/categories-dashboard";
import { adminMetadata } from "@/lib/admin-pages";
import { getCategoriesDashboard, getCategoryReviewQueue } from "@/services/categories-admin.service";

export const dynamic = "force-dynamic";
export const metadata = adminMetadata("/admin/categories");

export default async function AdminCategoriesPage() {
  const [data, review] = await Promise.all([getCategoriesDashboard(), getCategoryReviewQueue()]);
  return (
    <>
      <AdminHeader title="Catégories" description="Registre officiel : production, objectifs, couverture et règles de classification, au même endroit." />
      <CategoriesDashboard initial={data} review={review} />
    </>
  );
}
