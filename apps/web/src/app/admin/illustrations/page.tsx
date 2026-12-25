import { AdminHeader } from "@/components/admin/admin-header";
import { IllustrationsPanel } from "@/components/admin/illustrations-panel";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin/illustrations");

export default function IllustrationsPage() {
  return (
    <div className="space-y-6">
      <AdminHeader title="Illustrations IA" description="Génération, contrôle qualité, budget et audit des images des articles." />
      <IllustrationsPanel />
    </div>
  );
}
