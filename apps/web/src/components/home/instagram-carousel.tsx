"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  Send,
  X,
} from "lucide-react";
import type { InstagramPost } from "@/services/instagram.service";

type InstagramCarouselProps = {
  username: string;
  avatar: string;
  posts: InstagramPost[];
};

const MAX_ROTATION_DEG = 46;
const AUTO_SCROLL_MS = 4500;

/**
 * Carrousel « coverflow » 3D au format iPhone dédié aux vidéos (Reels) de @bobonewscom.
 * Défile automatiquement en douceur ; un clic sur l'iPhone central lit directement la vidéo
 * dans l'écran (avec repli automatique vers Instagram si le flux direct est indisponible).
 */
export function InstagramCarousel({ username, avatar, posts }: InstagramCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);
  const activeIndexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [playing, setPlaying] = useState<{ shortcode: string; videoUrl: string } | null>(null);
  const [loadingShortcode, setLoadingShortcode] = useState<string | null>(null);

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
        card.style.zIndex = "";
        card.style.setProperty("--card-shade", "0");
        return;
      }
      const clamped = Math.max(-2.5, Math.min(2.5, offset));
      const rotate = Math.max(-MAX_ROTATION_DEG, Math.min(MAX_ROTATION_DEG, -clamped * 34));
      const scale = 1 - Math.min(distance, 2.5) * 0.11;
      const depth = -Math.min(distance, 2.5) * 125;
      const pull = -clamped * card.offsetWidth * 0.18;
      card.style.transform = `translateX(${pull}px) translateZ(${depth}px) rotateY(${rotate}deg) scale(${scale})`;
      card.style.zIndex = String(100 - Math.round(distance * 10));
      card.style.setProperty("--card-shade", String(Math.min(distance, 1.5) * 0.3));
    });

    if (closest !== activeIndexRef.current) {
      setPlaying((current) => {
        const nextPost = posts[closest];
        return current && nextPost && current.shortcode === nextPost.shortcode ? current : null;
      });
    }

    activeIndexRef.current = closest;
    setActiveIndex(closest);
  }, [posts]);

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

  const scrollToIndex = useCallback((index: number) => {
    const track = trackRef.current;
    const card = track?.children[index] as HTMLElement | undefined;
    if (!track || !card) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({
      left: card.offsetLeft + card.offsetWidth / 2 - track.clientWidth / 2,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, []);

  // Défilement automatique fluide en boucle, mis en pause pendant la lecture, au survol ou si reduced-motion.
  useEffect(() => {
    if (posts.length <= 1 || isPaused || isHovering || playing || loadingShortcode) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    const timer = window.setInterval(() => {
      if (drag.current || document.hidden) return;
      const next = (activeIndexRef.current + 1) % posts.length;
      scrollToIndex(next);
    }, AUTO_SCROLL_MS);

    return () => window.clearInterval(timer);
  }, [posts.length, isPaused, isHovering, playing, loadingShortcode, scrollToIndex]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || !trackRef.current) return;
    if ((event.target as HTMLElement).closest("video, .instagram-reel__close")) return;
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
    window.setTimeout(() => {
      drag.current = null;
    }, 0);
    if (moved) scrollToIndex(activeIndexRef.current);
  };

  const playReel = async (post: InstagramPost) => {
    setLoadingShortcode(post.shortcode);
    try {
      const response = await fetch(`/api/instagram/reel/${encodeURIComponent(post.shortcode)}`);
      if (response.ok) {
        const data = (await response.json()) as { videoUrl?: string | null };
        if (data.videoUrl) {
          setPlaying({ shortcode: post.shortcode, videoUrl: data.videoUrl });
          setLoadingShortcode(null);
          return;
        }
      }
    } catch {
      // Repli vers Instagram si la lecture intégrée échoue.
    }
    setLoadingShortcode(null);
    window.open(post.permalink, "_blank", "noopener,noreferrer");
  };

  const onCardAction = (index: number, post: InstagramPost) => {
    if (drag.current?.moved) return;
    if (index !== activeIndex) {
      setPlaying(null);
      scrollToIndex(index);
      return;
    }
    void playReel(post);
  };

  if (!posts.length) return null;

  const active = posts[activeIndex] ?? posts[0];
  const goPrev = () => {
    setPlaying(null);
    scrollToIndex((activeIndex - 1 + posts.length) % posts.length);
  };
  const goNext = () => {
    setPlaying(null);
    scrollToIndex((activeIndex + 1) % posts.length);
  };

  return (
    <div
      className="instagram-coverflow"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      onFocusCapture={() => setIsHovering(true)}
      onBlurCapture={() => setIsHovering(false)}
    >
      <div
        ref={trackRef}
        className="instagram-coverflow__track"
        data-scroll-x="true"
        role="list"
        tabIndex={0}
        aria-label={`Vidéos Instagram de @${username} (flèches gauche et droite pour faire défiler)`}
        onScroll={scheduleLayout}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            goNext();
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            goPrev();
          }
        }}
      >
        {posts.map((post, index) => {
          const isActive = index === activeIndex;
          const isPlaying = isActive && playing?.shortcode === post.shortcode;
          const isLoading = isActive && loadingShortcode === post.shortcode;

          return (
            <article
              key={post.shortcode}
              className={`instagram-iphone-card${isActive ? " is-active" : ""}`}
              role="listitem"
            >
              <div className="instagram-iphone">
                <div className="instagram-iphone__screen instagram-iphone__screen--reel">
                  {isPlaying && playing ? (
                    <div className="instagram-reel__player">
                      <video
                        src={playing.videoUrl}
                        poster={post.image}
                        controls
                        autoPlay
                        playsInline
                        onError={() => {
                          setPlaying(null);
                          window.open(post.permalink, "_blank", "noopener,noreferrer");
                        }}
                      />
                      <button
                        type="button"
                        className="instagram-reel__close"
                        onClick={() => setPlaying(null)}
                        aria-label="Fermer la lecture vidéo"
                      >
                        <X aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="instagram-reel__trigger"
                      onClick={() => onCardAction(index, post)}
                      aria-label={
                        isActive
                          ? `Lire la vidéo : ${post.title}`
                          : `Afficher la vidéo : ${post.title}`
                      }
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.image}
                        alt=""
                        width={640}
                        height={1138}
                        loading={index < 3 ? "eager" : "lazy"}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className="instagram-reel__poster"
                      />

                      <span className="instagram-reel__badge" aria-hidden="true">
                        Reels
                      </span>

                      <span className="instagram-reel__play" aria-hidden="true">
                        {isLoading ? (
                          <Loader2 className="h-6 w-6 animate-spin" />
                        ) : (
                          <Play className="h-6 w-6 translate-x-0.5" fill="currentColor" />
                        )}
                      </span>

                      <div className="instagram-reel__rail" aria-hidden="true">
                        <Heart className="h-4 w-4" />
                        <MessageCircle className="h-4 w-4" />
                        <Send className="h-4 w-4" />
                      </div>

                      <div className="instagram-reel__overlay">
                        <div className="instagram-reel__author">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={avatar}
                            alt=""
                            width={24}
                            height={24}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                          />
                          <span>@{username}</span>
                        </div>
                        <p className="instagram-reel__title">{post.title}</p>
                        <span className="instagram-reel__homebar" aria-hidden="true" />
                      </div>
                    </button>
                  )}
                </div>

                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/instagram/iphone-frame.png"
                  alt=""
                  aria-hidden="true"
                  width={149}
                  height={306}
                  className="instagram-iphone__frame"
                  draggable={false}
                />
              </div>
            </article>
          );
        })}
      </div>

      <div className="instagram-coverflow__caption" aria-live="polite">
        <button
          type="button"
          className="podcast-coverflow__arrow"
          onClick={goPrev}
          aria-label="Vidéo Instagram précédente"
        >
          <ChevronLeft aria-hidden="true" />
        </button>

        <div className="instagram-coverflow__meta">
          <p className="podcast-card__title">{active.title}</p>
          <div className="instagram-coverflow__submeta">
            <span className="podcast-card__date tabular-nums">
              {activeIndex + 1} / {posts.length} · @{username}
            </span>
            <a
              href={active.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="instagram-coverflow__open"
            >
              Voir sur Instagram <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              className="instagram-coverflow__toggle"
              onClick={() => setIsPaused((value) => !value)}
              aria-pressed={isPaused}
              aria-label={isPaused ? "Reprendre le défilement automatique" : "Mettre le défilement en pause"}
              title={isPaused ? "Reprendre le défilement" : "Pause"}
            >
              {isPaused ? <Play aria-hidden="true" className="h-3 w-3" /> : <Pause aria-hidden="true" className="h-3 w-3" />}
              <span>{isPaused ? "Lecture" : "Auto"}</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          className="podcast-coverflow__arrow"
          onClick={goNext}
          aria-label="Vidéo Instagram suivante"
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
