import { ImageIcon, Video } from "lucide-react";
import type { AdminMedia } from "@/data/mock-admin";
import { formatAdminDate } from "@/lib/admin";

export function MediaGrid({ media }: { media: AdminMedia[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {media.map((item) => {
        const Icon = item.type === "video" ? Video : ImageIcon;

        return (
          <article key={item.id} className="border border-neutral-200 bg-white">
            <div className="flex aspect-[4/3] items-center justify-center bg-neutral-100 text-neutral-500">
              <Icon className="h-10 w-10" aria-hidden="true" />
            </div>
            <div className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold text-neutral-950">{item.title}</h2>
                <span className="border border-neutral-300 px-2 py-1 text-xs font-semibold text-neutral-600">{item.type}</span>
              </div>
              <p className="text-sm leading-5 text-neutral-600">{item.alt}</p>
              <p className="break-all text-xs text-neutral-500">{item.url}</p>
              {item.linkedArticleSlug ? <p className="text-xs text-neutral-500">Article lié : {item.linkedArticleSlug}</p> : null}
              <p className="text-xs text-neutral-500">Ajouté le {formatAdminDate(item.uploadedAt)}</p>
            </div>
          </article>
        );
      })}
    </div>
  );
}
