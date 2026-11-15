/**
 * Comptes officiels Bobo News sur les réseaux sociaux.
 *
 * Les comptes se gèrent dans l'administration (/admin/reseaux) et sont stockés
 * par le Worker ; voir services/social.service.ts. Les variables Vercel
 * (NEXT_PUBLIC_FACEBOOK_URL, …) restent lues en secours, si le Worker ne répond
 * pas. Un réseau dont l'adresse n'appartient pas au bon domaine n'est jamais
 * affiché : le site ne peut donc pas pointer vers un compte inexistant.
 */
export type SocialPlatform = "facebook" | "instagram" | "threads" | "tiktok" | "linkedin" | "x" | "youtube" | "bluesky" | "telegram" | "whatsapp";

export type SocialAccount = { platform: SocialPlatform; label: string; url: string };

/** Ordre d'affichage, libellés et domaines autorisés. */
export const SOCIAL_PLATFORMS: Array<{ platform: SocialPlatform; label: string; hosts: RegExp; envValue: string | undefined }> = [
  { platform: "instagram", label: "Instagram", hosts: /(^|\.)instagram\.com$/, envValue: process.env.NEXT_PUBLIC_INSTAGRAM_URL },
  { platform: "tiktok", label: "TikTok", hosts: /(^|\.)tiktok\.com$/, envValue: process.env.NEXT_PUBLIC_TIKTOK_URL },
  { platform: "facebook", label: "Facebook", hosts: /(^|\.)(facebook\.com|fb\.com)$/, envValue: process.env.NEXT_PUBLIC_FACEBOOK_URL },
  { platform: "threads", label: "Threads", hosts: /(^|\.)threads\.(net|com)$/, envValue: process.env.NEXT_PUBLIC_THREADS_URL },
  { platform: "linkedin", label: "LinkedIn", hosts: /(^|\.)linkedin\.com$/, envValue: process.env.NEXT_PUBLIC_LINKEDIN_URL },
  { platform: "x", label: "X", hosts: /(^|\.)(x\.com|twitter\.com)$/, envValue: process.env.NEXT_PUBLIC_X_URL },
  { platform: "youtube", label: "YouTube", hosts: /(^|\.)youtube\.com$/, envValue: process.env.NEXT_PUBLIC_YOUTUBE_URL },
  { platform: "bluesky", label: "Bluesky", hosts: /(^|\.)bsky\.app$/, envValue: process.env.NEXT_PUBLIC_BLUESKY_URL },
  { platform: "telegram", label: "Telegram", hosts: /(^|\.)(t\.me|telegram\.me)$/, envValue: process.env.NEXT_PUBLIC_TELEGRAM_URL },
  { platform: "whatsapp", label: "WhatsApp", hosts: /(^|\.)(whatsapp\.com|wa\.me)$/, envValue: process.env.NEXT_PUBLIC_WHATSAPP_URL },
];

export function isValidSocialUrl(value: string | undefined, hosts: RegExp) {
  if (!value) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && hosts.test(url.hostname.toLowerCase()) && url.pathname.length > 1;
  } catch {
    return false;
  }
}

/** Comptes déclarés dans les variables Vercel (secours si le Worker ne répond pas). */
export function getSocialAccounts(): SocialAccount[] {
  return SOCIAL_PLATFORMS.filter((entry) => isValidSocialUrl(entry.envValue, entry.hosts)).map((entry) => ({ platform: entry.platform, label: entry.label, url: entry.envValue!.trim() }));
}

/** Garde les comptes valides, dans l'ordre d'affichage du site. */
export function sanitizeSocialAccounts(values: Array<{ platform?: unknown; url?: unknown }>): SocialAccount[] {
  return SOCIAL_PLATFORMS.flatMap((entry) => {
    const found = values.find((value) => value.platform === entry.platform);
    const url = typeof found?.url === "string" ? found.url.trim() : undefined;
    return url && isValidSocialUrl(url, entry.hosts) ? [{ platform: entry.platform, label: entry.label, url }] : [];
  });
}

export type ShareNetwork = "facebook" | "x" | "linkedin" | "whatsapp";

/** Adresse de l'article marquée pour la mesure d'audience (source = réseau). */
export function taggedArticleUrl(canonical: string, network: string) {
  const url = new URL(canonical);
  url.searchParams.set("utm_source", network);
  url.searchParams.set("utm_medium", "social");
  url.searchParams.set("utm_campaign", "partage");
  return url.toString();
}

export function shareUrl(network: ShareNetwork, canonical: string, title: string) {
  const link = encodeURIComponent(taggedArticleUrl(canonical, network));
  const text = encodeURIComponent(title);
  switch (network) {
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${link}`;
    case "x":
      return `https://x.com/intent/post?url=${link}&text=${text}`;
    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${link}`;
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(`${title} ${taggedArticleUrl(canonical, "whatsapp")}`)}`;
  }
}

/** Mots-dièse tirés des étiquettes de l'article (Instagram, TikTok, LinkedIn). */
export function hashtags(tags: string[] = [], category?: string, max = 5) {
  const values = [...tags, category ?? "", "BoboNews"].map((tag) =>
    tag.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/gi, " ").trim().split(/\s+/).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(""),
  );
  return [...new Set(values.filter((value) => value.length > 2 && value.length < 30))].slice(0, max).map((value) => `#${value}`);
}

/** Textes prêts à publier pour chaque réseau, à partir de l'article. */
export function socialCaptions(article: { title: string; excerpt?: string; tags?: string[]; categoryLabel?: string }, canonical: string) {
  const excerpt = (article.excerpt ?? "").replace(/\s+/g, " ").trim();
  const tags = hashtags(article.tags, article.categoryLabel);
  const xBase = `${article.title}`;
  const xLink = taggedArticleUrl(canonical, "x");
  const xRoom = 280 - 24 - 2; // un lien compte pour 23 caractères sur X
  return {
    facebook: `${article.title}\n\n${excerpt}\n\n${taggedArticleUrl(canonical, "facebook")}`,
    x: `${xBase.length > xRoom ? `${xBase.slice(0, xRoom - 1).trimEnd()}…` : xBase} ${xLink}`,
    linkedin: `${article.title}\n\n${excerpt}\n\n${taggedArticleUrl(canonical, "linkedin")}\n\n${tags.slice(0, 3).join(" ")}`,
    instagram: `${article.title}\n\n${excerpt}\n\nL'article complet : lien en bio · bobo-news.com\n\n${tags.join(" ")}`,
    tiktok: `${article.title} · ${tags.slice(0, 4).join(" ")}`,
  };
}
