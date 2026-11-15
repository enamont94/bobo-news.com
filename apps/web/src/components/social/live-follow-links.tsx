import { getLiveSocialAccounts } from "@/services/social.service";
import { FollowLinks } from "./follow-links";

/** FollowLinks avec les comptes gérés dans l'administration (/admin/reseaux). */
export async function LiveFollowLinks(props: { variant?: "light" | "dark"; title?: string }) {
  return <FollowLinks {...props} accounts={await getLiveSocialAccounts()} />;
}
