import { callWorker } from "@/lib/server/worker-api";
import { MediaDashboard } from "./media-dashboard";

export const metadata = {
  title: "Médiathèque | Administration",
};

export default async function MediaPage() {
  const res = await callWorker<any[]>("/articles?limit=100&summary=1", { next: { revalidate: 0 } });
  const articles = res.ok ? (res.data || []) : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-neutral-900">Médiathèque</h1>
        <p className="mt-2 text-neutral-600">
          Gérez les photographies et les licences des articles récents.
        </p>
      </div>
      
      <MediaDashboard initialArticles={articles} />
    </div>
  );
}

