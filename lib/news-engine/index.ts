import { DEFAULT_RSS_SOURCES } from "./config";
import { fetchDailyNews } from "./rss";
import { groupSimilarNews, keepVerifiedTopics } from "./grouping";
import { selectArticleImage } from "./images";
import { generateWithOpenRouter } from "./openrouter";
import type { GeneratedArticle, GenerationFailure, RssSource } from "./types";

export async function generateDailyArticles(options?: {
  sources?: RssSource[];
  limit?: number;
}): Promise<Array<GeneratedArticle | GenerationFailure>> {
  const sourceSummaries = await fetchDailyNews(options?.sources ?? DEFAULT_RSS_SOURCES);
  const verifiedTopics = keepVerifiedTopics(groupSimilarNews(sourceSummaries)).slice(0, options?.limit ?? 3);

  if (verifiedTopics.length === 0) {
    return [
      {
        status: "skipped",
        reason: "No topics found with at least 2 reliable sources.",
      },
    ];
  }

  return Promise.all(
    verifiedTopics.map(async (topic) => {
      try {
        const generated = await generateWithOpenRouter(topic);
        const selectedImage = selectArticleImage(topic);

        return {
          topicId: topic.id,
          status: "generated",
          ...generated,
          image: {
            selectedUrl: selectedImage.selectedUrl,
            source: selectedImage.source,
            prompt: generated.image.prompt,
            aiGenerationOptionalPaidFeature: true,
          },
          sources: topic.sources,
        } satisfies GeneratedArticle;
      } catch (error) {
        return {
          topicId: topic.id,
          status: "failed",
          reason: error instanceof Error ? error.message : "Unknown generation error",
        } satisfies GenerationFailure;
      }
    }),
  );
}
