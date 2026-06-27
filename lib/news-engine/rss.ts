import type { RssSource, SourceSummary } from "./types";

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function stripHtml(value: string) {
  return decodeXml(value).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function pickTag(xml: string, tag: string) {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeXml(match[1]).trim() : undefined;
}

function pickAtomLink(xml: string) {
  const href = xml.match(/<link[^>]+href=["']([^"']+)["'][^>]*>/i)?.[1];
  return href ? decodeXml(href).trim() : undefined;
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
    const title = stripHtml(pickTag(item, "title") ?? "");
    const summary = stripHtml(pickTag(item, "description") ?? pickTag(item, "summary") ?? pickTag(item, "content:encoded") ?? "");
    const url = stripHtml(pickTag(item, "link") ?? pickAtomLink(item) ?? "");
    const publishedAt = stripHtml(pickTag(item, "pubDate") ?? pickTag(item, "updated") ?? pickTag(item, "published") ?? "");
    const image = pickImage(item);

    return {
      sourceId: source.id,
      sourceName: source.name,
      title,
      summary: summary.slice(0, 700),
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
