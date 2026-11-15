import { AdminHeader } from "@/components/admin/admin-header";
import { SocialAccountsManager } from "@/components/admin/social-accounts-manager";
import { adminMetadata } from "@/lib/admin-pages";
import { getAdminSocialData } from "@/services/social.service";

export const metadata = adminMetadata("/admin/reseaux");
export const dynamic = "force-dynamic";

export default async function AdminSocialPage() {
  const { error, ...data } = await getAdminSocialData();
  return (
    <>
      <AdminHeader
        title="Réseaux sociaux"
        description="Tous les comptes Bobo News au même endroit : adresses affichées sur le site, abonnés et dernières publications, publication automatique des nouveaux articles."
      />
      <SocialAccountsManager initial={data} loadError={error} />
    </>
  );
}
