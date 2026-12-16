import { ArrowUpRight } from "lucide-react";
import { SocialIcon } from "@/components/social/social-icon";
import { InstagramCarousel } from "@/components/home/instagram-carousel";
import { getInstagramFeed } from "@/services/instagram.service";

export async function InstagramSection() {
  const feed = await getInstagramFeed();
  if (!feed.posts.length) return null;

  return (
    <section
      id="instagram-bobonews"
      className="instagram-section bn-liquid my-8"
      aria-labelledby="instagram-section-title"
    >
      <header className="podcast-show__header instagram-section__header">
        <div>
          <p className="podcast-show__kicker instagram-section__kicker">
            <SocialIcon platform="instagram" className="h-4 w-4" />
            Instagram Reels · @{feed.username}
          </p>
          <h2 id="instagram-section-title">Les vidéos Bobo News sur Instagram</h2>
          <p className="podcast-show__tagline">
            Les interviews, reportages rapides et formats courts de la rédaction, au format iPhone.
          </p>
        </div>

        <div className="podcast-show__meta">
          <span className="tabular-nums">{feed.posts.length} vidéos</span>
          <a href={feed.profileUrl} target="_blank" rel="noopener noreferrer">
            Voir les Reels <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </div>
      </header>

      <InstagramCarousel username={feed.username} avatar={feed.avatar} posts={feed.posts} />
    </section>
  );
}
