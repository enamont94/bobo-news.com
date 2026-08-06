const BLOCKED_IMAGE_DOMAINS = ["lemonde.fr", "france24.com", "franceinfo.fr", "francetvinfo.fr", "bfmtv.com", "cnews.fr", "rfi.fr", "youtube.com", "ytimg.com", "instagram.com", "facebook.com", "x.com", "twitter.com", "tiktok.com", "linkedin.com", "reddit.com", "lefigaro.fr", "liberation.fr", "ouest-france.fr", "leparisien.fr", "20minutes.fr"];
const BLOCKED_PATTERNS = [/logo/i, /favicon/i, /icon/i, /pixel/i, /tracking/i, /spacer/i, /blank/i, /placeholder/i, /banner/i, /badge/i, /avatar/i, /profile/i, /author/i, /button/i, /sprite/i, /thumbnail/i, /loading/i, /screenshot/i, /capture/i, /watermark/i, /illustration/i, /graphic/i, /\.svg(?:$|\?)/i, /\.gif(?:$|\?)/i];

export function isLogoUrl(url?: string): boolean { return Boolean(url && /logo|favicon|icon|avatar|sprite|badge/i.test(url)); }
export function isBlockedDomain(hostname: string): boolean { const host = hostname.toLowerCase(); return BLOCKED_IMAGE_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`)); }
export function isFromBlockedDomain(url: string): boolean { try { return isBlockedDomain(new URL(url).hostname); } catch { return true; } }
export function isLikelyNonEditorialImage(candidate: { title?: string; imageUrl?: string; sourcePageUrl?: string }): boolean { return BLOCKED_PATTERNS.some((pattern) => pattern.test(`${candidate.title ?? ""} ${candidate.imageUrl ?? ""} ${candidate.sourcePageUrl ?? ""}`)); }

export function scoreImageCandidate(candidate: { title: string; sourceDomain: string; sourceName: string; imageUrl: string; width: number; height: number }, queryTerms: string[]): number {
  let score = 0; const haystack = `${candidate.title} ${candidate.sourceDomain} ${candidate.sourceName}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  for (const term of queryTerms) if (term.length > 2 && haystack.includes(term.toLowerCase())) score += 15;
  if (candidate.width >= 1200) score += 15; else if (candidate.width >= 800) score += 5;
  if (candidate.height >= 675) score += 10; else if (candidate.height >= 450) score += 5;
  const ratio = candidate.width && candidate.height ? candidate.width / candidate.height : 0;
  if (ratio >= 1.3 && ratio <= 2.1) score += 15; else if (ratio > 0 && ratio < 0.9) score -= 25;
  if (isLikelyNonEditorialImage(candidate)) score -= 100;
  return score;
}
export function meetsMinimumScore(score: number): boolean { return score >= 45; }
