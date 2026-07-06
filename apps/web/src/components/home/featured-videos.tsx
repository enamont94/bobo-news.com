import { VideoCard } from "./video-card";
import { SectionHeader } from "@/components/ui/section-header";
import type { Video } from "@/lib/types";

type FeaturedVideosProps = {
  videos: Video[];
};

export function FeaturedVideos({ videos }: FeaturedVideosProps) {
  const [lead, ...secondary] = videos;

  return (
    <section>
      <SectionHeader title="Vidéos à la une" />
      {lead ? <VideoCard video={lead} lead /> : null}
      <div className="mt-5 grid gap-0 divide-y divide-neutral-200 sm:grid-cols-2 sm:gap-4 sm:divide-y-0 md:grid-cols-3">
        {secondary.map((video) => (
          <VideoCard key={video.id} video={video} />
        ))}
      </div>
    </section>
  );
}
