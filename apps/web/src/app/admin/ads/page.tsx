import { AdminHeader } from "@/components/admin/admin-header";
import { AdSlotsTable } from "@/components/admin/ad-slots-table";
import { adminAdSlots } from "@/data/mock-admin";

export default function AdminAdsPage() {
  return (
    <>
      <AdminHeader
        title="Publicités"
        description="Visualisation des emplacements publicitaires prévus, sans régie ni diffusion réelle pour ce MVP."
      />
      <AdSlotsTable slots={adminAdSlots} />
    </>
  );
}
