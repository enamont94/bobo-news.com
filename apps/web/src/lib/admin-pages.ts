/**
 * Pages de l'administration : titre et description utilisés partout (onglet
 * du navigateur, aperçu d'un lien partagé, page de connexion). Aucune donnée
 * du site n'y figure : un aperçu de lien ne révèle que le nom de la page.
 */
export type AdminPageInfo = { title: string; description: string };

const PAGES: Record<string, AdminPageInfo> = {
  "/admin": { title: "Accueil", description: "Vue d’ensemble de Bobo News : articles publiés, brouillons à relire et activité du jour." },
  "/admin/guide": { title: "Guide", description: "Premiers pas, mode d’emploi de chaque espace et questions fréquentes de l’administration." },
  "/admin/categories": { title: "Catégories", description: "Registre officiel des catégories : production, objectifs, couverture et règles de classification." },
  "/admin/pilotage": { title: "Pilotage", description: "Les chiffres clés du site analysés par l’IA, avec des recommandations applicables d’un clic." },
  "/admin/office": { title: "Bureau des agents", description: "Les 4 agents IA de Bobo News en direct : veille RSS, rédaction, réseaux sociaux et publication." },
  "/admin/editorial": { title: "Éditorial", description: "La rédaction automatique : brouillons prêts, textes à réécrire et articles par rubrique." },
  "/admin/articles": { title: "Articles", description: "Tous les articles de Bobo News : recherche, modification et publication." },
  "/admin/articles/new": { title: "Nouvel article", description: "Rédiger et publier un nouvel article sur Bobo News." },
  "/admin/redaction": { title: "Rédaction", description: "Relecture et publication des articles envoyés par les rédacteurs." },
  "/admin/redacteurs": { title: "Rédacteurs", description: "Comptes des rédacteurs et statistiques de lecture de leurs articles." },
  "/admin/podcasts": { title: "Podcasts", description: "Gestion des épisodes affichés sur la page Podcasts du site." },
  "/admin/reseaux": { title: "Réseaux sociaux", description: "Comptes officiels Bobo News affichés sur le site, et accès au Studio de publication." },
  "/admin/diffusion": { title: "Diffusion", description: "Textes et visuels prêts à publier pour chaque réseau social." },
  "/admin/media": { title: "Médias", description: "Photographies et licences des articles." },
  "/admin/illustrations": { title: "Illustrations IA", description: "Génération, contrôle qualité, budget et audit des images des articles." },
  "/admin/ads": { title: "Publicités", description: "Encarts publicitaires affichés sur le site." },
  "/admin/traffic": { title: "Audience", description: "Visiteurs en direct, pages vues et articles les plus lus." },
  "/admin/settings": { title: "Paramètres", description: "Réglages de la publication automatique." },
  "/admin/mission-control": { title: "Mission Control", description: "Santé de la production : consommation D1, cache, copies de secours, disponibilité et déploiements." },
};

const PATTERNS: Array<[RegExp, AdminPageInfo]> = [
  [/^\/admin\/articles\/[^/]+\/edit$/, { title: "Modifier un article", description: "Modification d’un article de Bobo News." }],
  [/^\/admin\/editorial\/drafts\/[^/]+$/, { title: "Aperçu d’un brouillon", description: "Aperçu d’un brouillon avant publication." }],
];

export const ADMIN_FALLBACK: AdminPageInfo = { title: "Administration", description: "Espace d’administration de Bobo News." };

/** Page d'administration correspondant à un chemin (sans paramètres). */
export function resolveAdminPage(pathname: string): AdminPageInfo {
  const path = pathname.replace(/\/+$/, "") || "/";
  return PAGES[path] ?? PATTERNS.find(([pattern]) => pattern.test(path))?.[1] ?? ADMIN_FALLBACK;
}

export function adminPageTitle(info: AdminPageInfo) {
  return info.title === ADMIN_FALLBACK.title ? "Administration Bobo News" : `${info.title} – Administration Bobo News`;
}

/** Robots d'aperçu de lien (messageries et réseaux), pas les moteurs d'indexation. */
export const LINK_PREVIEW_BOTS = /facebookexternalhit|facebookcatalog|Facebot|WhatsApp|TelegramBot|Twitterbot|LinkedInBot|Slackbot|Discordbot|SkypeUriPreview|Viber|Pinterest|redditbot|vkShare|Embedly|Iframely|Mastodon|SignalBot|Snapchat|Line\/|KakaoTalk|Bluesky|Cardyb|MicrosoftPreview|Google-PageRenderer/i;

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Page minimale servie aux robots d'aperçu : métadonnées de la page partagée, sans contenu privé. */
export function adminPreviewHtml(pathname: string, origin: string) {
  const info = resolveAdminPage(pathname);
  const title = adminPageTitle(info);
  const url = `${origin}${pathname}`;
  const image = `${origin}/partage/image?${new URLSearchParams({ title: info.title, kicker: "Administration Bobo News" })}`;
  const meta = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(info.description)}">`,
    `<meta name="robots" content="noindex, nofollow">`,
    `<link rel="canonical" href="${escapeHtml(url)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Bobo News">`,
    `<meta property="og:locale" content="fr_FR">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(info.description)}">`,
    `<meta property="og:url" content="${escapeHtml(url)}">`,
    `<meta property="og:image" content="${escapeHtml(image)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${escapeHtml(title)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(info.description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(image)}">`,
  ].join("\n");
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8">\n${meta}\n</head><body><p>${escapeHtml(title)} — page réservée à l’équipe. <a href="/admin-login?next=${encodeURIComponent(pathname)}">Se connecter</a></p></body></html>`;
}

/** Métadonnées d'une page d'administration (titre d'onglet, jamais indexée). */
export function adminMetadata(path: string) {
  const info = resolveAdminPage(path);
  return { title: { absolute: adminPageTitle(info) }, description: info.description };
}
