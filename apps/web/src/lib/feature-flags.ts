/**
 * Feature flags serveur.
 *
 * L'assistant IA de lecture est désactivé par défaut : il ne doit consommer
 * aucun crédit OpenRouter tant qu'il n'est pas explicitement activé.
 * Activation : `ENABLE_ARTICLE_ASSISTANT=true` (serveur) ou
 * `NEXT_PUBLIC_ENABLE_ARTICLE_ASSISTANT=true` (build public).
 */
function isTruthy(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "on";
}

export function isArticleAssistantEnabled(): boolean {
  return (
    isTruthy(process.env.ENABLE_ARTICLE_ASSISTANT) ||
    isTruthy(process.env.NEXT_PUBLIC_ENABLE_ARTICLE_ASSISTANT)
  );
}
