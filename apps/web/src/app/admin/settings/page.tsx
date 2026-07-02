import { AdminHeader } from "@/components/admin/admin-header";
import { SettingsPanel } from "@/components/admin/settings-panel";
import { adminSettings } from "@/data/mock-admin";

export default function AdminSettingsPage() {
  return (
    <>
      <AdminHeader
        title="Paramètres"
        description="Configuration éditoriale de référence pour l'automatisation future, affichée en lecture seule pour ce MVP."
      />
      <SettingsPanel settings={adminSettings} />
    </>
  );
}
