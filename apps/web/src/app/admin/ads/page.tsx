import { AdminHeader } from "@/components/admin/admin-header";
import { AdSlotsTable } from "@/components/admin/ad-slots-table";
import { adminAdSlots } from "@/data/mock-admin";

export default function AdminAdsPage() {
  return (
    <>
      <AdminHeader
        title="Publicites"
        description="Pilotage local des emplacements publicitaires internes, sans regie tierce ni diffusion externe."
      />
      <AdSlotsTable slots={adminAdSlots} />
    </>
  );
}
