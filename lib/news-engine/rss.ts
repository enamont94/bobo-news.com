import type { RssSource, SourceSummary } from "./types";
import { cleanArticleText, createCleanExcerpt, decodeHtmlEntities, stripHtml } from "@/lib/text";

function pickTag(xml: string, tag: string) {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeHtmlEntities(match[1]).trim() : undefined;
}

function pickAtomLink(xml: string) {
  const href = xml.match(/<link[^>]+href=["']([^"']+)["'][^>]*>/i)?.[1];
  return href ? decodeHtmlEntities(href).trim() : undefined;
}

function pickImage(xml: string) {
  const mediaUrl = xml.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i)?.[1];
  const enclosure = xml.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]+type=["']image\//i)?.[1];
  const htmlImage = xml.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
  return mediaUrl ?? enclosure ?? htmlImage;
}

function parseItems(xml: string) {
  const itemMatches = [...xml.matchAll(/<item[\s\S]*?<\/item>/gi)].map((match) => match[0]);

  if (itemMatches.length > 0) {
    return itemMatches;
  }

  return [...xml.matchAll(/<entry[\s\S]*?<\/entry>/gi)].map((match) => match[0]);
}

export async function fetchRssSource(source: RssSource): Promise<SourceSummary[]> {
  const response = await fetch(source.url, {
    headers: {
      Accept: "application/rss+xml, application/xml, text/xml",
      "User-Agent": "BoboNewsBot/1.0",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`RSS fetch failed for ${source.name}: ${response.status}`);
  }

  const xml = await response.text();
  return parseItems(xml).slice(0, 20).map((item) => {
    const title = cleanArticleText(pickTag(item, "title") ?? "");
    const rawSummary = pickTag(item, "description") ?? pickTag(item, "summary") ?? pickTag(item, "content:encoded") ?? "";
    const summary = createCleanExcerpt(title, stripHtml(rawSummary));
    const url = cleanArticleText(pickTag(item, "link") ?? pickAtomLink(item) ?? "");
    const publishedAt = cleanArticleText(pickTag(item, "pubDate") ?? pickTag(item, "updated") ?? pickTag(item, "published") ?? "");
    const image = pickImage(item);

    return {
      sourceId: source.id,
      sourceName: cleanArticleText(source.name),
      title,
      summary,
      url,
      publishedAt,
      image,
    };
  }).filter((item) => item.title && item.url);
}

export async function fetchDailyNews(sources: RssSource[]) {
  const settled = await Promise.allSettled(sources.map(fetchRssSource));
  return settled.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
}
