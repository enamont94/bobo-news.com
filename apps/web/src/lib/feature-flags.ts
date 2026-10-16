/**
 * Server feature flags.
 *
 * The article assistant is enabled by default: answers are produced by the
 * Worker, which holds the OpenRouter key. It can be explicitly disabled with
 * ENABLE_ARTICLE_ASSISTANT=false / NEXT_PUBLIC_ENABLE_ARTICLE_ASSISTANT=false.
 */
function isFalsey(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === "false" || normalized === "0" || normalized === "no" || normalized === "off";
}

export function isArticleAssistantEnabled(): boolean {
  if (
    isFalsey(process.env.ENABLE_ARTICLE_ASSISTANT) ||
    isFalsey(process.env.NEXT_PUBLIC_ENABLE_ARTICLE_ASSISTANT)
  ) {
    return false;
  }

  return true;
}
