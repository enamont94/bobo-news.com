import { AdminHeader } from "@/components/admin/admin-header";
import { WritersTeam } from "@/components/admin/writers-team";

export const metadata = { title: "Rédacteurs | Administration" };

export default function AdminWritersPage() {
  return (
    <>
      <AdminHeader title="Rédacteurs" description="Créez les comptes de vos rédacteurs et suivez la lecture de leurs articles." />
      <WritersTeam />
    </>
  );
}
