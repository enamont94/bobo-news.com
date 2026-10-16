import { AdminHeader } from "@/components/admin/admin-header";
import { SettingsPanel } from "@/components/admin/settings-panel";
import { adminSettings } from "@/data/mock-admin";

export default function AdminSettingsPage() {
  return (
    <>
      <AdminHeader
        title="Paramètres"
        description="Configuration éditoriale en production : 1 article par heure (24 par jour), collecte RSS, relecture IA et assistant de lecture actifs."
      />
      <SettingsPanel settings={adminSettings} />
    </>
  );
}
