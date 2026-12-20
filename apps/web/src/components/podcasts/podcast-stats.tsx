"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, Eye, Mic, PlaySquare } from "lucide-react";
import type { PodcastStats } from "@/services/podcasts.service";

const numberFormat = new Intl.NumberFormat("fr-FR");

/** Compteur qui défile de 0 jusqu'à la valeur quand le bandeau apparaît à l'écran. */
function useCountUp(target: number, duration = 1400) {
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    // Sans animation si l'utilisateur l'a demandé : la valeur finale s'affiche d'un coup.
    const ms = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : duration;
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const progress = ms ? Math.min(1, (now - start) / ms) : 1;
          const eased = 1 - Math.pow(1 - progress, 3);
          setValue(Math.round(target * eased));
          if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.3 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [target, duration]);

  return { ref, value };
}

/** Chiffres clés de la page podcasts : vues cumulées en grand, puis émissions, vidéos et heures. */
export function PodcastStatsBand({ stats }: { stats: PodcastStats }) {
  const { ref, value } = useCountUp(stats.totalViews);

  return (
    <section className="podcast-stats" aria-label="Chiffres clés des podcasts">
      <div ref={ref} className="podcast-stats__main">
        <p className="podcast-stats__label">
          <Eye aria-hidden="true" className="h-4 w-4" /> Vues cumulées
        </p>
        <p className="podcast-stats__value tabular-nums" aria-label={`${numberFormat.format(stats.totalViews)} vues cumulées`}>
          {numberFormat.format(value)}
        </p>
        <p className="podcast-stats__note">Sur YouTube, pour les vidéos de toutes nos émissions.</p>
      </div>
      <dl className="podcast-stats__grid">
        <div>
          <dt><Mic aria-hidden="true" className="h-4 w-4" /> Émissions</dt>
          <dd className="tabular-nums">{numberFormat.format(stats.shows)}</dd>
        </div>
        <div>
          <dt><PlaySquare aria-hidden="true" className="h-4 w-4" /> Vidéos</dt>
          <dd className="tabular-nums">{numberFormat.format(stats.videos)}</dd>
        </div>
        <div>
          <dt><Clock aria-hidden="true" className="h-4 w-4" /> Heures de programmes</dt>
          <dd className="tabular-nums">{numberFormat.format(stats.hours)}</dd>
        </div>
      </dl>
    </section>
  );
}
