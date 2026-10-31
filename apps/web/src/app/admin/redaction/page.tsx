import { AdminHeader } from "@/components/admin/admin-header";
import { EditorialDesk } from "@/components/admin/editorial-desk";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin/redaction");

export default function AdminRedactionPage() {
  return (
    <>
      <AdminHeader title="Rédaction" description="Relisez et publiez les articles envoyés par vos rédacteurs." />
      <EditorialDesk />
    </>
  );
}
