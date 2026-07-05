import { Plus } from "lucide-react";
import { AdminHeader } from "@/components/admin/admin-header";
import { MediaGrid } from "@/components/admin/media-grid";
import { adminMedia } from "@/data/mock-admin";

export default function AdminMediaPage() {
  return (
    <>
      <AdminHeader
        title="Médias"
        description="Première médiathèque visuelle mockée. Cloudflare R2 sera branché plus tard."
        action={
          <button type="button" className="touch-target inline-flex items-center gap-2 bg-neutral-950 px-4 py-3 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" />
            Ajouter un média
          </button>
        }
      />
      <MediaGrid media={adminMedia} />
    </>
  );
}
