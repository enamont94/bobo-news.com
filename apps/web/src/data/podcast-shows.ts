/**
 * Émissions de la page /podcasts : un carrousel par émission.
 * Les chaînes sont archivées chaque jour par .github/workflows/sync-podcasts.yml
 * (voir podcast-channels.json) ; les nouvelles vidéos arrivent aussi via le flux RSS YouTube.
 */
export type PodcastShowConfig = {
  slug: string;
  name: string;
  kicker: string;
  tagline: string;
  channelId: string;
  handle?: string;
  accent: string;
  /** "videos" : formats longs (16:9) ; "shorts" : formats courts verticaux. */
  kind: "videos" | "shorts";
  /** Playlist YouTube : l'émission affiche cette playlist plutôt que toute la chaîne. */
  playlistId?: string;
  /** Exclut de la chaîne les vidéos de ces playlists (elles ont leur propre carrousel). */
  excludePlaylists?: string[];
  /** Nombre maximal de vidéos affichées dans le carrousel (les plus récentes). */
  limit?: number;
  matchesTitle?: (title: string) => boolean;
  minDurationSeconds?: number;
};

function isCaBouillonne(title: string) {
  return /(?:^|[^a-z])[cç]a[\s_-]*bouillon{1,2}e\b/i.test(title.normalize("NFC"));
}

export const CA_BOUILLONNE_PLAYLIST = "PLr3qsKs9YcnPdMoW3Wf_vgumUrYD1eH73";

export const podcastShows: PodcastShowConfig[] = [
  {
    slug: "rizlaine-sellika",
    name: "The Rizlaine Podcast",
    kicker: "Podcast",
    tagline: "Les vidéos de The Rizlaine Podcast.",
    matchesTitle: (title) => !isCaBouillonne(title),
    excludePlaylists: [CA_BOUILLONNE_PLAYLIST],
    channelId: "UCEO6h8ZH3bsPwsB5pt1lR2A",
    handle: "@RizlaineSellika",
    accent: "#ec4899",
    kind: "videos",
  },
  {
    slug: "ca-bouillonne",
    name: "Ça Bouillonne",
    kicker: "Émission",
    tagline: "Les vidéos de Ça Bouillonne.",
    playlistId: CA_BOUILLONNE_PLAYLIST,
    channelId: "UCEO6h8ZH3bsPwsB5pt1lR2A",
    handle: "@RizlaineSellika",
    accent: "#c2410c",
    kind: "videos",
  },
  {
    slug: "faktuel",
    name: "Faktuel",
    kicker: "Émission",
    tagline: "La conversation au coin des faits.",
    channelId: "UCJQGLjQx7vam5ssYN6MNbvw",
    handle: "@faktuel2025",
    accent: "#0369a1",
    kind: "videos",
  },
  {
    slug: "actu-clap",
    name: "Actu Clap",
    kicker: "Cinéma",
    tagline: "Les acteurs, réalisateurs et créateurs du cinéma racontent leur parcours et leurs histoires de vie.",
    channelId: "UCUdI4aoDuGPeniPJmVrlCSg",
    handle: "@Actu_Clap",
    accent: "#f59e0b",
    kind: "videos",
  },
  {
    slug: "long-format",
    name: "Long Format",
    kicker: "Grand entretien",
    tagline: "Une heure d’entretien avec un invité pour analyser l’actualité dans le détail.",
    channelId: "UC_Q8PUorK6qzydQXL8E_VaQ",
    handle: "@LELONGFORMAT",
    accent: "#ef4444",
    kind: "videos",
  },
  {
    slug: "bobo-prod",
    name: "Bobo Prod",
    kicker: "Production",
    tagline: "Émissions, podcasts et coulisses signés Bobo Prod, la production audiovisuelle nouvelle génération.",
    channelId: "UCeYqrGCjgs5HqoJAJl3EhGQ",
    handle: "@BoboProd.France",
    accent: "#31cdcf",
    kind: "videos",
  },
  {
    slug: "objectif-planete-propre",
    name: "Objectif Planète Propre",
    kicker: "Environnement",
    tagline: "Ludovic Franceschet, éboueur à Paris, sur le terrain : rencontres et actions de nettoyage pour une planète plus propre.",
    channelId: "UCyJWZgwk5YRPZpDxkiOvLQQ",
    handle: "@ludovicf_off5353",
    accent: "#3b82f6",
    kind: "videos",
  },
  {
    slug: "the-grizzly-show",
    name: "The Grizzly Show",
    kicker: "Émission",
    tagline: "Les épisodes de The Grizzly Show.",
    channelId: "UCLVh8zdGUnhGo7qFBsg6qZA",
    handle: "@TheGrizzlyShow",
    accent: "#a16207",
    kind: "videos",
  },
  {
    slug: "grenade",
    name: "Grenade",
    kicker: "Podcast",
    tagline: "Grenade, le podcast de Mathias Leboeuf.",
    channelId: "UCKiedhObuXYiZ5tYguXoofQ",
    handle: "@mathiasleboeuf",
    accent: "#16a34a",
    kind: "videos",
  },
  {
    slug: "hors-jeux",
    name: "Hors Jeux",
    kicker: "Entretiens",
    tagline: "Hors Jeux, avec le journaliste et présentateur Achille Ash.",
    channelId: "UCQI_s00kebtp6XxzRSK-r7w",
    handle: "@achille1603",
    accent: "#7c3aed",
    kind: "videos",
  },
];
