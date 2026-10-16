import { AdminHeader } from "@/components/admin/admin-header";
import { EditorialDesk } from "@/components/admin/editorial-desk";

export const metadata = { title: "Rédaction | Administration" };

export default function AdminRedactionPage() {
  return (
    <>
      <AdminHeader title="Rédaction" description="Relisez et publiez les articles de vos rédacteurs, et gérez leurs accès." />
      <EditorialDesk />
    </>
  );
}
