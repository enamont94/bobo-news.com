import { callWorker } from "@/lib/server/worker-api";
import { MediaDashboard, type MediaArticle } from "./media-dashboard";
import { AdminHeader } from "@/components/admin/admin-header";
import { PhotoStrategyPanel } from "@/components/admin/photo-strategy-panel";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin/media");

export default async function MediaPage() {
  const res = await callWorker<MediaArticle[]>("/articles?limit=50&summary=1", { next: { revalidate: 0 } });
  const articles = res.ok ? (res.data || []) : [];

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Médiathèque"
        description="Photos internet en priorité, images générées par IA quand le quota du jour est épuisé."
      />
      <PhotoStrategyPanel />
      <MediaDashboard initialArticles={articles} />
    </div>
  );
}
