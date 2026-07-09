/**
 * Server feature flags.
 *
 * The article assistant is enabled automatically when a server-side
 * OPENROUTER_API_KEY exists. It can still be explicitly enabled or disabled
 * with ENABLE_ARTICLE_ASSISTANT / NEXT_PUBLIC_ENABLE_ARTICLE_ASSISTANT.
 */
function isTruthy(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "on";
}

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

  return (
    isTruthy(process.env.ENABLE_ARTICLE_ASSISTANT) ||
    isTruthy(process.env.NEXT_PUBLIC_ENABLE_ARTICLE_ASSISTANT) ||
    Boolean(process.env.OPENROUTER_API_KEY?.trim())
  );
}
