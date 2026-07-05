import { AdminHeader } from "@/components/admin/admin-header";
import { AdSlotsTable } from "@/components/admin/ad-slots-table";
import { getAdminAdSlots } from "@/services/ads.service";

export const dynamic = "force-dynamic";

export default async function AdminAdsPage() {
  const slots = await getAdminAdSlots();

  return (
    <>
      <AdminHeader
        title="Publicites"
        description="Pilotage local des emplacements publicitaires internes, sans regie tierce ni diffusion externe."
      />
      <AdSlotsTable slots={slots} />
    </>
  );
}
