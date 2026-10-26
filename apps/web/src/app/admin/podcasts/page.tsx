import { AdminHeader } from "@/components/admin/admin-header";
import { PodcastManager } from "@/components/admin/podcast-manager";
import { getAdminPodcastEpisodes } from "@/services/podcast-episodes.service";

export const dynamic = "force-dynamic";

export default async function AdminPodcastsPage() {
  const { episodes, error } = await getAdminPodcastEpisodes();
  return (
    <>
      <AdminHeader
        title="Podcasts"
        description="Ajoutez, modifiez, publiez et ordonnez les épisodes. Chaque enregistrement met à jour la page publique /podcasts immédiatement."
      />
      <PodcastManager initialEpisodes={episodes} loadError={error} />
    </>
  );
}
