import { AdminHeader } from "@/components/admin/admin-header";
import { AdSlotsTable } from "@/components/admin/ad-slots-table";
import { getAdminAdSlots } from "@/services/ads.service";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin/ads");

export const dynamic = "force-dynamic";

export default async function AdminAdsPage() {
  const slots = await getAdminAdSlots();

  return (
    <>
      <AdminHeader
        title="Publicités"
        description="Choisissez les encarts publicitaires affichés sur le site et leur contenu."
      />
      <AdSlotsTable slots={slots} />
    </>
  );
}
