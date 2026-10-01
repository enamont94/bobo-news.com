import { normalizeForComparison } from "./structured-content";
import { isKnownMisleadingImageUrl } from "../media/image-policy";

export type EditorialQaStatus = "publish_allowed" | "automatic_correction_required" | "human_review_required";
export type EditorialQaReport = { status: EditorialQaStatus; reasons: string[] };

export function inspectEditorialQuality(input: {
  title?: string | null;
  excerpt?: string | null;
  content?: string | null;
  category?: string | null;
  slug?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  imageCredit?: string | null;
  imageSource?: string | null;
  imageKind?: string | null;
  imageRightsVerified?: boolean;
  sourceUrls?: string[];
  sourceCount?: number;
  minimumLength?: number;
}): EditorialQaReport {
  const reasons: string[] = [];
  const title = input.title?.trim() ?? "";
  const excerpt = input.excerpt?.trim() ?? "";
  const content = input.content?.trim() ?? "";
  if (title.length < 15 || title.length > 180) reasons.push("title_incoherent");
  if (excerpt.length < 50 || excerpt.length > 320 || !/[.!?]$/.test(excerpt)) reasons.push("excerpt_incoherent");
  if (!input.category?.trim()) reasons.push("category_missing");
  if (!input.slug?.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug.trim())) reasons.push("slug_invalid");
  if (content.length < (input.minimumLength ?? 5000)) reasons.push("content_too_short");

  const paragraphs = content.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const headings = [...content.matchAll(/^#{2,3}\s+(.+)$/gm)].map((match) => normalizeForComparison(match[1]));
  if (headings.length < 2) reasons.push("sections_missing");
  if (new Set(headings).size !== headings.length) reasons.push("duplicate_heading");
  const prose = paragraphs.filter((part) => !/^#{1,6}\s/.test(part) && part.length >= 50);
  const normalizedProse = prose.map(normalizeForComparison);
  if (new Set(normalizedProse).size !== normalizedProse.length) reasons.push("duplicate_paragraph");
  if (normalizedProse.length > 1 && normalizedProse[0] === normalizeForComparison(excerpt)) reasons.push("duplicate_introduction");
  const conclusionHeadings = headings.filter((heading) => /^(conclusion|en conclusion|pour conclure)$/.test(heading));
  if (conclusionHeadings.length > 1) reasons.push("duplicate_conclusion");
  if (normalizedProse.length > 2) {
    for (let left = 0; left < normalizedProse.length; left++) {
      const a = new Set(normalizedProse[left].split(" ").filter((word) => word.length >= 5));
      if (a.size < 20) continue;
      for (let right = left + 1; right < normalizedProse.length; right++) {
        const b = new Set(normalizedProse[right].split(" ").filter((word) => word.length >= 5));
        if (b.size < 20) continue;
        const shared = [...a].filter((word) => b.has(word)).length;
        if (shared / Math.min(a.size, b.size) >= 0.88) {
          reasons.push("substantially_duplicate_section");
          left = normalizedProse.length;
          break;
        }
      }
    }
  }

  const urls = [...new Set((input.sourceUrls ?? []).filter((url) => /^https?:\/\//i.test(url)))];
  const domains = new Set(urls.map((url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } }).filter(Boolean));
  const sourceCount = urls.length ? domains.size : input.sourceCount ?? 0;
  if (sourceCount === 0) reasons.push("source_missing");
  else if (sourceCount < 2) reasons.push("source_independence_unverified");
  const sensitive = /\b(arrestation|arrete|accusation|accuse|enquete|meurtre|viol|conflit|guerre|sante|maladie|epidemie|election|candidat|terroris|securite|police|militaire)\b/i.test(normalizeForComparison(`${title} ${content.slice(0, 600)}`));
  if (sensitive) reasons.push("sensitive_facts_require_review");
  const category = normalizeForComparison(input.category ?? "");
  const topic = normalizeForComparison(`${title} ${excerpt}`);
  if (category === "science" && /\b(arrestation|arrete|police|militaire|attaque|conflit|securite)\b/.test(topic)) reasons.push("category_topic_mismatch");

  if (input.imageUrl?.trim()) {
    if (isKnownMisleadingImageUrl(input.imageUrl)) reasons.push("known_misleading_image");
    if (!/^https?:\/\//i.test(input.imageUrl)) reasons.push("image_url_invalid");
    if (!input.imageAlt?.trim()) reasons.push("image_alt_missing");
    if (!input.imageSource?.trim() || !input.imageCredit?.trim()) reasons.push("image_rights_unverified");
    if (!input.imageRightsVerified) reasons.push("image_license_unrecorded");
    if (/^(fallback|stock|logo)$/i.test(input.imageKind ?? "")) reasons.push("image_relevance_unverified");
  }
  // An honest image-free article is publishable; an unverified illustration is not.
  const humanReasons = new Set(["source_missing", "source_independence_unverified", "sensitive_facts_require_review", "category_topic_mismatch", "image_rights_unverified", "image_license_unrecorded", "image_relevance_unverified", "known_misleading_image", "substantially_duplicate_section"]);
  const status: EditorialQaStatus = reasons.some((reason) => humanReasons.has(reason)) ? "human_review_required"
    : reasons.length ? "automatic_correction_required" : "publish_allowed";
  return { status, reasons };
}
