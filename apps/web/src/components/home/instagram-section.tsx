import { ArrowUpRight, Film } from "lucide-react";
import { InstagramCarousel } from "@/components/home/instagram-carousel";
import { getInstagramFeed } from "@/services/instagram.service";

export async function InstagramSection() {
  const feed = await getInstagramFeed();
  if (!feed.posts.length) return null;

  return (
    <section
      id="videos-actualite"
      className="instagram-section bn-liquid my-8"
      aria-labelledby="instagram-section-title"
    >
      <header className="podcast-show__header instagram-section__header">
        <div>
          <p className="podcast-show__kicker instagram-section__kicker">
            <Film aria-hidden="true" className="h-4 w-4" />
            Bobo News · Vidéo
          </p>
          <h2 id="instagram-section-title">Les vidéos de Bobo News sur l’actualité</h2>
          <p className="podcast-show__tagline">
            Les interviews, reportages de terrain et formats courts de la rédaction.
          </p>
        </div>

        <div className="podcast-show__meta">
          <span className="tabular-nums">{feed.posts.length} vidéos</span>
          <a href={feed.profileUrl} target="_blank" rel="noopener noreferrer">
            Toutes nos vidéos <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </div>
      </header>

      <InstagramCarousel avatar={feed.avatar} posts={feed.posts} />
    </section>
  );
}
