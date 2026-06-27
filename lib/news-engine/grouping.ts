import { MIN_RELIABLE_SOURCES_PER_TOPIC } from "./config";
import type { NewsTopic, SourceSummary } from "./types";

const STOPWORDS = new Set([
  "dans",
  "avec",
  "pour",
  "plus",
  "des",
  "les",
  "une",
  "sur",
  "aux",
  "son",
  "ses",
  "par",
  "est",
  "sont",
  "the",
  "and",
  "for",
  "that",
  "this",
  "from",
  "after",
]);

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function keywordsFor(item: SourceSummary) {
  return normalize(`${item.title} ${item.summary}`)
    .split(" ")
    .filter((word) => word.length > 3 && !STOPWORDS.has(word))
    .slice(0, 24);
}

function overlapScore(a: string[], b: string[]) {
  const setA = new Set(a);
  const common = b.filter((word) => setA.has(word));
  return common.length / Math.max(Math.min(a.length, b.length), 1);
}

export function groupSimilarNews(items: SourceSummary[]): NewsTopic[] {
  const topics: NewsTopic[] = [];

  for (const item of items) {
    const keywords = keywordsFor(item);
    const match = topics.find((topic) => overlapScore(topic.keywords, keywords) >= 0.28);

    if (match) {
      if (!match.sources.some((source) => source.url === item.url)) {
        match.sources.push(item);
        match.keywords = Array.from(new Set([...match.keywords, ...keywords])).slice(0, 34);
      }
      continue;
    }

    topics.push({
      id: normalize(item.title).replace(/\s+/g, "-").slice(0, 80),
      title: item.title,
      keywords,
      sources: [item],
      image: item.image,
    });
  }

  return topics;
}

export function keepVerifiedTopics(topics: NewsTopic[]) {
  return topics
    .map((topic) => {
      const uniqueSources = new Map(topic.sources.map((source) => [source.sourceId, source]));
      return { ...topic, sources: Array.from(uniqueSources.values()) };
    })
    .filter((topic) => topic.sources.length >= MIN_RELIABLE_SOURCES_PER_TOPIC);
}
