import { callWorker } from "@/lib/server/worker-api";
import { MediaDashboard } from "./media-dashboard";
import { AdminHeader } from "@/components/admin/admin-header";
import type { ComponentProps } from "react";

export const metadata = {
  title: "Médiathèque | Administration",
};

export default async function MediaPage() {
  const res = await callWorker<ComponentProps<typeof MediaDashboard>["initialArticles"]>("/articles/admin?limit=100");
  const articles = res.ok && Array.isArray(res.data) ? res.data : [];

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Médiathèque"
        description="Gérez les photographies et les licences des articles récents."
      />
      {!res.ok ? <p role="alert" className="border border-red-200 bg-red-50 p-4 text-sm text-red-800">{res.message ?? "Impossible de charger la médiathèque."}</p> : null}
      <MediaDashboard initialArticles={articles} />
    </div>
  );
}
