/**
 * Émissions de la page /podcasts : un carrousel par créateur.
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
  /** Nombre maximal de vidéos affichées dans le carrousel (les plus récentes). */
  limit?: number;
  minDurationSeconds?: number;
};

export const podcastShows: PodcastShowConfig[] = [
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
];
