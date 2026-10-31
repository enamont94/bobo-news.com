import { AdminHeader } from "@/components/admin/admin-header";
import { PodcastManager } from "@/components/admin/podcast-manager";
import { getAdminPodcastEpisodes } from "@/services/podcast-episodes.service";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin/podcasts");

export const dynamic = "force-dynamic";

export default async function AdminPodcastsPage() {
  const { episodes, error } = await getAdminPodcastEpisodes();
  return (
    <>
      <AdminHeader
        title="Podcasts"
        description="Ajoutez un épisode, publiez-le en un clic : la page Podcasts du site se met à jour aussitôt."
      />
      <PodcastManager initialEpisodes={episodes} loadError={error} />
    </>
  );
}
