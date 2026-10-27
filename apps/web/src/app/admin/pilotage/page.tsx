import { AdminHeader } from "@/components/admin/admin-header";
import { InsightsDashboard } from "@/components/admin/insights-dashboard";
import { getInsights } from "@/services/insights.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pilotage | Administration" };

export default async function AdminPilotagePage() {
  const data = await getInsights(30);
  return (
    <>
      <AdminHeader title="Pilotage" description="Tous les chiffres clés du site, analysés par l’IA, avec des recommandations que vous appliquez d’un clic." />
      <InsightsDashboard initial={data} initialDays={30} />
    </>
  );
}
