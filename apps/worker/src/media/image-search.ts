const BLOCKED_IMAGE_DOMAINS = ["publicsenat.fr", "rmcsport.bfmtv.com", "rmc.bfmtv.com", "lemonde.fr", "france24.com", "franceinfo.fr", "francetvinfo.fr", "bfmtv.com", "cnews.fr", "rfi.fr", "youtube.com", "ytimg.com", "instagram.com", "facebook.com", "x.com", "twitter.com", "tiktok.com", "linkedin.com", "reddit.com", "lefigaro.fr", "liberation.fr", "ouest-france.fr", "leparisien.fr", "20minutes.fr"];
const BLOCKED_PATTERNS = [/logo/i, /favicon/i, /icon/i, /pixel/i, /tracking/i, /spacer/i, /blank/i, /placeholder/i, /badge/i, /avatar/i, /profile/i, /author/i, /button/i, /sprite/i, /thumbnail/i, /loading/i, /watermark/i, /banner/i, /poster/i, /infographic/i, /screenshot/i, /caption/i, /\.svg(?:$|\?)/i, /\.gif(?:$|\?)/i];

export function isLogoUrl(url?: string): boolean { return Boolean(url && /logo|favicon|icon|avatar|sprite|badge/i.test(url)); }
// Banques d'images et archives libres : jamais considérées comme des confrères.
const ARCHIVE_IMAGE_DOMAINS = ["wikimedia.org", "wikipedia.org", "openverse.org", "staticflickr.com", "flickr.com", "unsplash.com", "pexels.com", "pixabay.com", "europeana.eu", "loc.gov", "archives.gov", "nasa.gov", "esa.int"];
// Politique éditoriale : aucune image reprise d'un média concurrent (« confrère »).
const PRESS_DOMAIN_PATTERN = /(^|[.-])(news|actu|actualite|journal|presse|press|gazette|tribune|herald|times|courrier|depeche|monde|figaro|parisien|liberation|lexpress|lepoint|nouvelobs|marianne|huffingtonpost|huffpost|lesechos|latribune|challenges|capital|mediapart|humanite|lacroix|reuters|apnews|afp|bbc|cnn|nytimes|washingtonpost|theguardian|lequipe|eurosport|rmc|europe1|rtl|tf1|tf1info|lci|m6|bfm|bfmtv|cnews|francetv|francetvinfo|franceinfo|radiofrance|franceinter|arte|euronews|france24|rfi|tv5monde|numerama|01net|frandroid|clubic|futura-sciences|sciencesetavenir|telerama|premiere|allocine|sofoot|ladepeche|sudouest|letelegramme|nicematin|midilibre|lavoixdunord|dna|estrepublicain|leprogres|ledauphine|lamontagne|20minutes|ouest-france|leparisien|lefigaro|lemonde|liberation|lci|msn|yahoo)([.-]|$)/i;

export function isArchiveDomain(hostname: string): boolean { const host = hostname.toLowerCase(); return ARCHIVE_IMAGE_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`)); }
export function isPressDomain(hostname: string): boolean { const host = hostname.toLowerCase(); return !isArchiveDomain(host) && PRESS_DOMAIN_PATTERN.test(host); }
export function isBlockedDomain(hostname: string): boolean { const host = hostname.toLowerCase(); return BLOCKED_IMAGE_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`)) || isPressDomain(host); }
export function isFromBlockedDomain(url: string): boolean { try { return isBlockedDomain(new URL(url).hostname); } catch { return true; } }
export function isLikelyNonEditorialImage(candidate: { title?: string; imageUrl?: string; sourcePageUrl?: string }): boolean { return BLOCKED_PATTERNS.some((pattern) => pattern.test(`${candidate.title ?? ""} ${candidate.imageUrl ?? ""} ${candidate.sourcePageUrl ?? ""}`)); }

export function scoreImageCandidate(candidate: { title: string; sourceDomain: string; sourceName: string; imageUrl: string; width: number; height: number }, queryTerms: string[]): number {
  let score = 0; const haystack = `${candidate.title} ${candidate.sourceDomain} ${candidate.sourceName}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  for (const term of queryTerms) if (term.length > 2 && haystack.includes(term.toLowerCase())) score += 15;
  if (candidate.width >= 1200) score += 15; else if (candidate.width >= 800) score += 5;
  if (candidate.height >= 675) score += 10; else if (candidate.height >= 450) score += 5;
  const ratio = candidate.width && candidate.height ? candidate.width / candidate.height : 0;
  if (ratio >= 0.8 && ratio <= 2.5) score += 10;
  if (isLikelyNonEditorialImage(candidate)) score -= 100;
  return score;
}
export function meetsMinimumScore(score: number): boolean { return score >= 25; }

// Banques d'images filigranées et réseaux sociaux : jamais en couverture.
const STOCK_OR_SOCIAL_DOMAINS = ["shutterstock.com", "alamy.com", "alamyimages.fr", "gettyimages.com", "gettyimages.fr", "istockphoto.com", "stock.adobe.com", "adobestock.com", "dreamstime.com", "depositphotos.com", "123rf.com", "freepik.com", "vecteezy.com", "canstockphoto.com", "bigstockphoto.com", "pond5.com", "agefotostock.com", "youtube.com", "ytimg.com", "instagram.com", "cdninstagram.com", "facebook.com", "fbcdn.net", "x.com", "twitter.com", "twimg.com", "tiktok.com", "linkedin.com", "licdn.com", "reddit.com", "redd.it", "pinterest.com", "pinimg.com", "lookaside.fbsbx.com"];
export function isStockOrSocialDomain(hostname: string): boolean { const host = (hostname ?? "").toLowerCase(); return Boolean(host) && STOCK_OR_SOCIAL_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`)); }

