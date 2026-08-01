export type ImageSearchRequest = { topic: string };

export function parseImageSearchRequest(input: unknown): ImageSearchRequest {
  if (!input || typeof input !== "object") throw new Error("INVALID_IMAGE_SEARCH_REQUEST");
  const topic = (input as { topic?: unknown }).topic;
  if (typeof topic !== "string" || topic.trim().length < 3 || topic.length > 300) {
    throw new Error("INVALID_IMAGE_SEARCH_TOPIC");
  }
  return { topic: topic.trim() };
}
