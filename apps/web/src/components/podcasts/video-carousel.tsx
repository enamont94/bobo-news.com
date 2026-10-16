"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import type { PodcastVideo } from "@/services/podcasts.service";

type VideoCarouselProps = {
  showName: string;
  videos: PodcastVideo[];
  vertical?: boolean;
};

/**
 * Carrousel de lecteurs vidéo YouTube (un carrousel = un créateur).
 * Chaque carte affiche la miniature ; le lecteur youtube-nocookie n'est chargé
 * qu'au clic, pour la vitesse de la page et la vie privée des lecteurs.
 */
export function VideoCarousel({ showName, videos, vertical = false }: VideoCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  const scroll = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: direction * track.clientWidth * 0.85, behavior: reduceMotion ? "auto" : "smooth" });
  };

  if (!videos.length) {
    return <p className="podcast-empty">Les vidéos de {showName} arrivent bientôt.</p>;
  }

  return (
    <div className={`podcast-carousel${vertical ? " podcast-carousel--vertical" : ""}`}>
      <button type="button" className="podcast-carousel__arrow podcast-carousel__arrow--prev" onClick={() => scroll(-1)} aria-label={`Vidéos précédentes de ${showName}`}>
        <ChevronLeft aria-hidden="true" />
      </button>
      <div ref={trackRef} className="podcast-carousel__track" role="list" aria-label={`Vidéos de ${showName}`}>
        {videos.map((video) => (
          <article key={video.id} className="podcast-card" role="listitem">
            <div className="podcast-card__player">
              {playing === video.id ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&modestbranding=1`}
                  title={video.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  loading="lazy"
                />
              ) : (
                <button type="button" className="podcast-card__thumb" onClick={() => setPlaying(video.id)} aria-label={`Lire : ${video.title}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`https://i.ytimg.com/vi/${video.id}/${vertical ? "oar2" : "hqdefault"}.jpg`} alt="" width={vertical ? 405 : 480} height={vertical ? 720 : 360} loading="lazy" decoding="async" />
                  <span className="podcast-card__play" aria-hidden="true">
                    <Play className="h-5 w-5" fill="currentColor" />
                  </span>
                  {video.duration ? <span className="podcast-card__duration">{formatDuration(video.duration)}</span> : null}
                </button>
              )}
            </div>
            <h3 className="podcast-card__title" title={video.title}>
              {video.title}
            </h3>
            {video.publishedAt ? <p className="podcast-card__date">{formatDate(video.publishedAt)}</p> : null}
          </article>
        ))}
      </div>
      <button type="button" className="podcast-carousel__arrow podcast-carousel__arrow--next" onClick={() => scroll(1)} aria-label={`Vidéos suivantes de ${showName}`}>
        <ChevronRight aria-hidden="true" />
      </button>
    </div>
  );
}

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(date) : "";
}
