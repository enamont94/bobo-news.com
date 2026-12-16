"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Heart,
  Layers,
  MessageCircle,
  Pause,
  Play,
  Send,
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
 * Carrousel « coverflow » 3D au format iPhone pour les publications Instagram de @bobonewscom.
 * Défile automatiquement en douceur, se met en pause au survol / focus / glisser,
 * et supporte souris, doigt, trackpad, clavier et flèches — inspiré du carrousel Podcasts.
 */
export function InstagramCarousel({ username, avatar, posts }: InstagramCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);
  const activeIndexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovering, setIsHovering] = useState(false);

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
      card.style.setProperty("--card-shade", String(Math.min(distance, 1.5) * 0.28));
    });

    activeIndexRef.current = closest;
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

  // Défilement automatique fluide en boucle, mis en pause au survol, au glisser ou si reduced-motion.
  useEffect(() => {
    if (posts.length <= 1 || isPaused || isHovering) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    const timer = window.setInterval(() => {
      if (drag.current || document.hidden) return;
      const next = (activeIndexRef.current + 1) % posts.length;
      scrollToIndex(next);
    }, AUTO_SCROLL_MS);

    return () => window.clearInterval(timer);
  }, [posts.length, isPaused, isHovering, scrollToIndex]);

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
    window.setTimeout(() => {
      drag.current = null;
    }, 0);
    if (moved) scrollToIndex(activeIndexRef.current);
  };

  const onCardClick = (event: React.MouseEvent<HTMLAnchorElement>, index: number) => {
    if (drag.current?.moved) {
      event.preventDefault();
      return;
    }
    if (index !== activeIndex) {
      event.preventDefault();
      scrollToIndex(index);
    }
  };

  if (!posts.length) return null;

  const active = posts[activeIndex] ?? posts[0];
  const goPrev = () => scrollToIndex((activeIndex - 1 + posts.length) % posts.length);
  const goNext = () => scrollToIndex((activeIndex + 1) % posts.length);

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
        aria-label={`Publications Instagram de @${username} (flèches gauche et droite pour faire défiler)`}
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
          return (
            <article
              key={post.shortcode}
              className={`instagram-iphone-card${isActive ? " is-active" : ""}`}
              role="listitem"
            >
              <a
                href={post.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="instagram-iphone"
                onClick={(event) => onCardClick(event, index)}
                draggable={false}
                aria-label={
                  isActive
                    ? `Ouvrir sur Instagram : ${post.title}`
                    : `Afficher la publication : ${post.title}`
                }
              >
                <div className="instagram-iphone__screen">
                  <div className="instagram-iphone__status" aria-hidden="true">
                    <span className="instagram-iphone__time">9:41</span>
                    <span className="instagram-iphone__island" />
                    <span className="instagram-iphone__signals">
                      <span className="instagram-iphone__signal-bar" />
                      <span className="instagram-iphone__battery" />
                    </span>
                  </div>

                  <div className="instagram-iphone__topbar">
                    <span className="instagram-iphone__avatar-ring">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={avatar}
                        alt=""
                        width={26}
                        height={26}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                      />
                    </span>
                    <div className="instagram-iphone__author">
                      <strong>{username}</strong>
                      <span>Bobo News</span>
                    </div>
                    {post.slideCount > 1 ? (
                      <span className="instagram-iphone__pill" title={`Carrousel de ${post.slideCount} vues`}>
                        <Layers aria-hidden="true" className="h-3 w-3" />
                        1/{post.slideCount}
                      </span>
                    ) : post.kind === "video" ? (
                      <span className="instagram-iphone__pill">Reel</span>
                    ) : null}
                  </div>

                  <div className="instagram-iphone__media">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={post.image}
                      alt={post.title}
                      width={720}
                      height={900}
                      loading={index < 3 ? "eager" : "lazy"}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      draggable={false}
                    />
                  </div>

                  <div className="instagram-iphone__footer">
                    <div className="instagram-iphone__actions" aria-hidden="true">
                      <div className="instagram-iphone__actions-left">
                        <Heart className="h-4 w-4" />
                        <MessageCircle className="h-4 w-4" />
                        <Send className="h-4 w-4" />
                      </div>
                      {post.slideCount > 1 ? (
                        <div className="instagram-iphone__dots">
                          {Array.from({ length: Math.min(post.slideCount, 5) }).map((_, dotIndex) => (
                            <span
                              key={dotIndex}
                              className={dotIndex === 0 ? "is-current" : undefined}
                            />
                          ))}
                        </div>
                      ) : null}
                      <Bookmark className="h-4 w-4" />
                    </div>

                    <p className="instagram-iphone__caption">
                      <strong>{username}</strong> {post.title}
                    </p>

                    <span className="instagram-iphone__homebar" aria-hidden="true" />
                  </div>
                </div>
              </a>
            </article>
          );
        })}
      </div>

      <div className="instagram-coverflow__caption" aria-live="polite">
        <button
          type="button"
          className="podcast-coverflow__arrow"
          onClick={goPrev}
          aria-label="Publication Instagram précédente"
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
              Voir le post <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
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
          aria-label="Publication Instagram suivante"
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
