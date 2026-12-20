"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import type { PodcastVideo } from "@/services/podcasts.service";
import { formatViews } from "@/lib/format-views";

type VideoCarouselProps = {
  showName: string;
  videos: PodcastVideo[];
  vertical?: boolean;
};

const MAX_ROTATION_DEG = 52;

/**
 * Carrousel « coverflow » de lecteurs vidéo YouTube (un carrousel = un créateur).
 * La vidéo centrale est de face ; les autres pivotent en 3D selon leur distance
 * au centre et l'ensemble tourne au glisser (doigt, souris, molette ou flèches).
 * Le lecteur youtube-nocookie n'est chargé qu'au clic sur la vidéo centrale.
 */
export function VideoCarousel({ showName, videos, vertical = false }: VideoCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // Place chaque carte en 3D selon sa distance (en largeurs de carte) au centre.
  const layout = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const center = track.scrollLeft + track.clientWidth / 2;
    let closest = 0;
    let closestDistance = Infinity;
    const cards = Array.from(track.children) as HTMLElement[];
    cards.forEach((card, index) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const offset = (cardCenter - center) / card.offsetWidth;
      const distance = Math.abs(offset);
      if (distance < closestDistance) {
        closestDistance = distance;
        closest = index;
      }
      if (reduceMotion) {
        card.style.transform = "";
        return;
      }
      const clamped = Math.max(-2.5, Math.min(2.5, offset));
      const rotate = Math.max(-MAX_ROTATION_DEG, Math.min(MAX_ROTATION_DEG, -clamped * 38));
      const scale = 1 - Math.min(distance, 2.5) * 0.11;
      const depth = -Math.min(distance, 2.5) * 140;
      // Les cartes se rapprochent du centre pour se chevaucher, comme un vrai coverflow.
      const pull = -clamped * card.offsetWidth * 0.22;
      card.style.transform = `translateX(${pull}px) translateZ(${depth}px) rotateY(${rotate}deg) scale(${scale})`;
      card.style.zIndex = String(100 - Math.round(distance * 10));
      card.style.setProperty("--card-shade", String(Math.min(distance, 1.5) * 0.35));
    });
    setActiveIndex(closest);
  }, []);

  const scheduleLayout = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(layout);
  }, [layout]);

  useEffect(() => {
    scheduleLayout();
    window.addEventListener("resize", scheduleLayout);
    return () => {
      window.removeEventListener("resize", scheduleLayout);
      cancelAnimationFrame(frame.current);
    };
  }, [scheduleLayout]);

  const scrollToIndex = (index: number) => {
    const track = trackRef.current;
    const card = track?.children[index] as HTMLElement | undefined;
    if (!track || !card) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - track.clientWidth / 2, behavior: reduceMotion ? "auto" : "smooth" });
  };

  // Glisser à la souris (le doigt et le trackpad utilisent le défilement natif).
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || !trackRef.current) return;
    drag.current = { x: event.clientX, scroll: trackRef.current.scrollLeft, moved: false };
    trackRef.current.classList.add("is-dragging");
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !trackRef.current) return;
    const delta = event.clientX - drag.current.x;
    if (Math.abs(delta) > 4) drag.current.moved = true;
    trackRef.current.scrollLeft = drag.current.scroll - delta;
  };
  const endDrag = () => {
    if (!trackRef.current || !drag.current) return;
    trackRef.current.classList.remove("is-dragging");
    const moved = drag.current.moved;
    window.setTimeout(() => (drag.current = null), 0);
    if (moved) scrollToIndex(activeIndex);
  };

  const onCardClick = (index: number, id: string) => {
    if (drag.current?.moved) return;
    if (index !== activeIndex) {
      scrollToIndex(index);
      return;
    }
    setPlaying(id);
  };

  if (!videos.length) {
    return <p className="podcast-empty">Les vidéos de {showName} arrivent bientôt.</p>;
  }

  const active = videos[activeIndex];

  return (
    <div className={`podcast-coverflow${vertical ? " podcast-coverflow--vertical" : ""}`}>
      <div
        ref={trackRef}
        className="podcast-coverflow__track"
        role="list"
        tabIndex={0}
        aria-label={`Vidéos de ${showName} (flèches gauche et droite pour tourner)`}
        onScroll={scheduleLayout}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") scrollToIndex(Math.min(videos.length - 1, activeIndex + 1));
          if (event.key === "ArrowLeft") scrollToIndex(Math.max(0, activeIndex - 1));
        }}
      >
        {videos.map((video, index) => (
          <article key={video.id} className={`podcast-card${index === activeIndex ? " is-active" : ""}`} role="listitem">
            <div className="podcast-card__player">
              {playing === video.id && index === activeIndex ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&modestbranding=1`}
                  title={video.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  loading="lazy"
                />
              ) : (
                <button
                  type="button"
                  className="podcast-card__thumb"
                  onClick={() => onCardClick(index, video.id)}
                  aria-label={index === activeIndex ? `Lire : ${video.title}` : `Afficher : ${video.title}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`https://i.ytimg.com/vi/${video.id}/${vertical ? "oar2" : "hqdefault"}.jpg`} alt="" width={vertical ? 405 : 480} height={vertical ? 720 : 360} loading="lazy" decoding="async" draggable={false} />
                  <span className="podcast-card__play" aria-hidden="true">
                    <Play className="h-5 w-5" fill="currentColor" />
                  </span>
                  {video.duration ? <span className="podcast-card__duration">{formatDuration(video.duration)}</span> : null}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      <div className="podcast-coverflow__caption" aria-live="polite">
        <button type="button" className="podcast-coverflow__arrow" onClick={() => scrollToIndex(Math.max(0, activeIndex - 1))} disabled={activeIndex === 0} aria-label={`Vidéo précédente de ${showName}`}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <div className="podcast-coverflow__meta">
          <p className="podcast-card__title">{active?.title}</p>
          <p className="podcast-card__date">
            {activeIndex + 1} / {videos.length}
            {active?.views ? ` · ${formatViews(active.views)}` : ""}
            {active?.publishedAt ? ` · ${formatDate(active.publishedAt)}` : ""}
          </p>
        </div>
        <button type="button" className="podcast-coverflow__arrow" onClick={() => scrollToIndex(Math.min(videos.length - 1, activeIndex + 1))} disabled={activeIndex === videos.length - 1} aria-label={`Vidéo suivante de ${showName}`}>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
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
