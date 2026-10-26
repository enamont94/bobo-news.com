"use client";

import { useRef, useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import type { PodcastMediaKind } from "@/services/podcast-episodes.service";

type PlayerEpisode = {
  slug: string;
  title: string;
  coverUrl: string | null;
  mediaKind: PodcastMediaKind;
  mediaUrl: string | null;
  embedUrl: string | null;
};

const EMBED_HEIGHT: Partial<Record<PodcastMediaKind, number>> = { spotify: 232, soundcloud: 300, apple: 175, deezer: 300 };
const PLATFORM: Partial<Record<PodcastMediaKind, string>> = { youtube: "YouTube", spotify: "Spotify", soundcloud: "SoundCloud", apple: "Apple Podcasts", deezer: "Deezer" };

/**
 * Lecteur d'un épisode selon son format : fichier audio ou vidéo, lecteur
 * intégré (YouTube, Spotify, SoundCloud, Apple Podcasts, Deezer) chargé au
 * clic seulement (page plus légère, aucun traceur tiers avant l'écoute), ou
 * simple lien. Chaque lancement compte une écoute.
 */
export function PodcastPlayer({ episode, playUrl }: { episode: PlayerEpisode; playUrl: string }) {
  const [loaded, setLoaded] = useState(false);
  const counted = useRef(false);

  function countPlay() {
    if (counted.current) return;
    counted.current = true;
    void fetch(playUrl, { method: "POST", keepalive: true }).catch(() => undefined);
  }

  if (episode.mediaKind === "audio" && episode.mediaUrl) {
    return (
      <div className="podcast-player podcast-player--audio">
        <audio controls preload="none" src={episode.mediaUrl} onPlay={countPlay} aria-label={`Écouter « ${episode.title} »`}>
          <a href={episode.mediaUrl}>Télécharger l’épisode</a>
        </audio>
      </div>
    );
  }

  if (episode.mediaKind === "video" && episode.mediaUrl) {
    return (
      <div className="podcast-player podcast-player--video">
        <video controls preload="metadata" playsInline src={episode.mediaUrl} poster={episode.coverUrl ?? undefined} onPlay={countPlay} aria-label={`Regarder « ${episode.title} »`} />
      </div>
    );
  }

  if (episode.embedUrl) {
    const isVideo = episode.mediaKind === "youtube";
    if (!loaded) {
      return (
        <button
          type="button"
          className={`podcast-player podcast-player__facade${isVideo ? " podcast-player--video" : ""}`}
          onClick={() => {
            setLoaded(true);
            countPlay();
          }}
          aria-label={`Lire « ${episode.title} » (lecteur ${PLATFORM[episode.mediaKind] ?? "externe"})`}
          style={episode.coverUrl ? { backgroundImage: `url(${JSON.stringify(episode.coverUrl)})` } : undefined}
        >
          <span className="podcast-player__play"><Play aria-hidden="true" /></span>
          <span className="podcast-player__platform">Écouter sur {PLATFORM[episode.mediaKind] ?? "le lecteur"}</span>
        </button>
      );
    }
    const src = isVideo ? `${episode.embedUrl}&autoplay=1` : episode.embedUrl;
    return (
      <div className={`podcast-player${isVideo ? " podcast-player--video" : " podcast-player--embed"}`} style={isVideo ? undefined : { height: EMBED_HEIGHT[episode.mediaKind] ?? 232 }}>
        <iframe
          src={src}
          title={episode.title}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
        />
      </div>
    );
  }

  if (episode.mediaUrl) {
    return (
      <a className="podcast-player podcast-player__link" href={episode.mediaUrl} target="_blank" rel="noopener noreferrer" onClick={countPlay}>
        <Play aria-hidden="true" /> Écouter l’épisode <ExternalLink aria-hidden="true" />
      </a>
    );
  }

  return null;
}
