import type { NewsTopic } from "./types";

function encodeQuery(value: string) {
  return encodeURIComponent(value.split(/\s+/).slice(0, 8).join(" "));
}

export function selectArticleImage(topic: NewsTopic) {
  const rssImage = topic.sources.find((source) => source.image)?.image;

  if (rssImage) {
    return {
      selectedUrl: rssImage,
      source: "rss" as const,
    };
  }

  return {
    selectedUrl: `https://source.unsplash.com/1200x675/?${encodeQuery(topic.title)}`,
    source: "unsplash" as const,
  };
}
