import { Play } from "lucide-react";
import { SectionHeader } from "@/components/ui/section-header";
import { ImagePlaceholder } from "@/components/media/image-placeholder";
import type { Video } from "@/lib/types";

type FeaturedVideosProps = {
  videos: Video[];
};

export function FeaturedVideos({ videos }: FeaturedVideosProps) {
  const [lead, ...secondary] = videos;

  return (
    <section>
      <SectionHeader title="Vidéos à la une" />
      {lead ? (
        <article>
          <div className="relative">
            <ImagePlaceholder label={lead.title} className="aspect-video min-h-0" />
            <span className="absolute bottom-3 left-3 bg-neutral-950 px-2 py-1 text-xs font-semibold text-white">{lead.duration}</span>
            <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-neutral-950 sm:h-14 sm:w-14">
              <Play aria-hidden="true" className="h-6 w-6 fill-current" />
            </span>
          </div>
          <h3 className="mt-4 text-lg font-semibold leading-tight text-neutral-950 sm:text-xl">{lead.title}</h3>
        </article>
      ) : null}
      <div className="mt-5 divide-y divide-neutral-200">
        {secondary.map((video) => (
          <article key={video.id} className="grid grid-cols-[80px_minmax(0,1fr)] gap-3 py-4 sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-4">
            <div className="relative">
              <ImagePlaceholder label={video.title} className="aspect-video min-h-0" />
              <span className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-neutral-950">
                <Play aria-hidden="true" className="h-4 w-4 fill-current" />
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-neutral-600">{video.duration}</p>
              <h3 className="mt-1 text-sm font-semibold leading-snug text-neutral-950">{video.title}</h3>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
