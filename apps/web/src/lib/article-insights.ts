import type { Article } from "@/lib/types";

export type ArticleInsight = { label: string; value: string; icon: "clock" | "map" | "fire" | "people" | "alert" | "money" | "road" | "school" | "thermometer" | "info" };
export type ArticleTimelineItem = { time: string; event: string };
const SOURCE_LIMIT = 40000;

export function articleSourceText(article: Article): string {
  return [article.title, article.excerpt, article.chapo, article.content, article.sections?.context, ...(article.sections?.facts ?? []), article.sections?.perspective].filter(Boolean).join("\n").slice(0, SOURCE_LIMIT);
}

export function extractArticleInsights(article: Article): ArticleInsight[] {
  const text = articleSourceText(article);
  const insights: ArticleInsight[] = [];
  addMatch(insights, text, /\b\d{1,2}\s*h(?:\s?\d{2})?\b/i, "Heure", "clock");
  addMatch(insights, text, /\b\d[\d\s,.]*\s*m(?:2|\u00b2|Â²)\b/i, "Surface", "fire");
  addMatch(insights, text, /\b\d[\d\s,.]*\s*(?:pompiers?|v(?:é|e)hicules?|engins?|lances?|secours?)\b/i, "Moyens engages", "people");
  addMatch(insights, text, /\b\d[\d\s,.]*\s*(?:victimes?|morts?|d(?:é|e)c(?:è|e)s)\b/i, "Victimes", "alert");
  addMatch(insights, text, /\b\d[\d\s,.]*\s*bless(?:é|e)s?\b/i, "Blesses", "alert");
  addMatch(insights, text, /\b\d[\d\s,.]*\s*(?:interpellations?|arrestations?)\b/i, "Interpellations", "people");
  addMatch(insights, text, /\b\d[\d\s,.]*\s*(?:€|euros?)\b/i, "Prejudice", "money");
  addMatch(insights, text, /(?:[-+]?\d{1,2}(?:[,.]\d+)?)\s*°?C\b/i, "Temperature", "thermometer");
  addMatch(insights, text, /\b(?:route|autoroute|trafic|circulation|d(?:é|e)viation|fermeture)\b[^.!?\n]{0,90}/i, "Circulation", "road");
  addMatch(insights, text, /\b(?:é|e)cole|coll(?:è|e)ge|lyc(?:é|e)e|universit(?:é|e)\b[^.!?\n]{0,90}/i, "Ecole", "school");
  addMatch(insights, text, /\b(?:a d(?:é|e)cid(?:é|e)|d(?:é|e)cision|adoption|adopt(?:é|e)|condamn(?:é|e)|condamnation)\b[^.!?\n]{0,100}/i, "Decision", "info");
  const location = extractLocation(text);
  if (location) insights.push({ label: "Lieu", value: location, icon: "map" });
  return dedupeInsights(insights).slice(0, 8);
}

export function extractArticleLocation(article: Article): string | undefined { return extractLocation(articleSourceText(article)); }

export function extractArticleTimeline(article: Article): ArticleTimelineItem[] {
  const text = articleSourceText(article).replace(/\r/g, " ");
  const events: ArticleTimelineItem[] = [];
  const pattern = /\b(\d{1,2}\s*h(?:\s?\d{2})?)\b\s*(?:[-–—:]\s*)?([^.!?\n]{8,150})/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) && events.length < 6) {
    const event = cleanValue(match[2]);
    if (event) events.push({ time: match[1].replace(/\s+/g, ""), event });
  }
  return events.filter((item, index, list) => list.findIndex((candidate) => candidate.time === item.time && candidate.event === item.event) === index).slice(0, 6);
}

export function extractArticleTakeaway(article: Article): string[] {
  const explicit = article.sections?.takeaway?.map(cleanValue).filter(Boolean) ?? [];
  if (explicit.length) return explicit.slice(0, 5);
  const facts = article.sections?.facts?.map(cleanValue).filter(Boolean) ?? [];
  if (facts.length) return facts.slice(0, 5);
  return articleSourceText(article).split(/(?<=[.!?])\s+/).map(cleanValue).filter((sentence) => sentence.length >= 45 && sentence.length <= 180).slice(0, 3);
}

function addMatch(target: ArticleInsight[], text: string, pattern: RegExp, label: string, icon: ArticleInsight["icon"]) {
  const match = text.match(pattern);
  if (!match?.[0]) return;
  const value = cleanValue(match[0]);
  if (value) target.push({ label, value, icon });
}

function extractLocation(text: string): string | undefined {
  const match = text.match(/\b(?:à|a|dans|près de|pres de|sur la commune de|au)\s+([A-ZÀ-ÖØ-Ý][^,.!?;\n]{2,48})/u);
  return match?.[1] ? cleanValue(match[1]) : undefined;
}

function cleanValue(value: string): string { return value.replace(/\s+/g, " ").replace(/^[\s:;,–—-]+|[\s:;,–—-]+$/g, "").trim().slice(0, 150); }
function dedupeInsights(insights: ArticleInsight[]): ArticleInsight[] { const seen = new Set<string>(); return insights.filter((insight) => { const key = `${insight.label}:${insight.value.toLocaleLowerCase("fr-FR")}`; if (seen.has(key)) return false; seen.add(key); return true; }); }
