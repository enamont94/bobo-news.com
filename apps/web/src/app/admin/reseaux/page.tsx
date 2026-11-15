import { AdminHeader } from "@/components/admin/admin-header";
import { SocialAccountsManager } from "@/components/admin/social-accounts-manager";
import { adminMetadata } from "@/lib/admin-pages";
import { getAdminSocialAccounts } from "@/services/social.service";

export const metadata = adminMetadata("/admin/reseaux");
export const dynamic = "force-dynamic";

export default async function AdminSocialPage() {
  const { accounts, error } = await getAdminSocialAccounts();
  return (
    <>
      <AdminHeader
        title="Réseaux sociaux"
        description="Les comptes officiels affichés sur le site. La publication et les statistiques se font dans le Studio Bobo News."
      />
      <SocialAccountsManager initialAccounts={accounts} loadError={error} />
    </>
  );
}
