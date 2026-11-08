/**
 * Comptes officiels Bobo News sur les réseaux sociaux.
 *
 * Aucun compte n'est écrit en dur : chaque lien vient d'une variable
 * d'environnement Vercel (NEXT_PUBLIC_FACEBOOK_URL, …). Un réseau sans
 * variable, ou dont l'adresse n'appartient pas au bon domaine, n'est jamais
 * affiché : le site ne peut donc pas pointer vers un compte inexistant.
 */
export type SocialPlatform = "facebook" | "instagram" | "tiktok" | "linkedin" | "x" | "youtube";

export type SocialAccount = { platform: SocialPlatform; label: string; url: string; production?: boolean };

const PLATFORMS: Array<{ platform: SocialPlatform; label: string; value: string | undefined; hosts: RegExp }> = [
  { platform: "instagram", label: "Instagram", value: process.env.NEXT_PUBLIC_INSTAGRAM_URL, hosts: /(^|\.)instagram\.com$/ },
  { platform: "tiktok", label: "TikTok", value: process.env.NEXT_PUBLIC_TIKTOK_URL, hosts: /(^|\.)tiktok\.com$/ },
  { platform: "facebook", label: "Facebook", value: process.env.NEXT_PUBLIC_FACEBOOK_URL, hosts: /(^|\.)(facebook\.com|fb\.com)$/ },
  { platform: "linkedin", label: "LinkedIn", value: process.env.NEXT_PUBLIC_LINKEDIN_URL, hosts: /(^|\.)linkedin\.com$/ },
  { platform: "x", label: "X", value: process.env.NEXT_PUBLIC_X_URL, hosts: /(^|\.)(x\.com|twitter\.com)$/ },
  { platform: "youtube", label: "YouTube", value: process.env.NEXT_PUBLIC_YOUTUBE_URL, hosts: /(^|\.)youtube\.com$/ },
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

export function getSocialAccounts(): SocialAccount[] {
  const productionUrls: Partial<Record<SocialPlatform, string | undefined>> = {
    x: process.env.NEXT_PUBLIC_BOBOPROD_X_URL,
    facebook: process.env.NEXT_PUBLIC_BOBOPROD_FACEBOOK_URL,
    instagram: process.env.NEXT_PUBLIC_BOBOPROD_INSTAGRAM_URL,
    youtube: process.env.NEXT_PUBLIC_BOBOPROD_YOUTUBE_URL || "https://www.youtube.com/@BoboProd.France",
  };
  return PLATFORMS.flatMap<SocialAccount>((entry) => {
    if (isValidSocialUrl(entry.value, entry.hosts)) return [{ platform: entry.platform, label: entry.label, url: entry.value!.trim(), production: false }];
    const fallback = productionUrls[entry.platform];
    return isValidSocialUrl(fallback, entry.hosts) ? [{ platform: entry.platform, label: entry.label, url: fallback!.trim(), production: true }] : [];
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

