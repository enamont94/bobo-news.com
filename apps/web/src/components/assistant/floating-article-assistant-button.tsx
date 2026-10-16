import { MessageCircle } from "lucide-react";

/** Bouton inerte affiché lorsque l'assistant est désactivé par configuration. */
export function FloatingArticleAssistantButton() {
  return (
    <button type="button" disabled aria-disabled title="Assistant bientôt disponible" className="article-assistant-fab">
      <MessageCircle aria-hidden="true" className="h-5 w-5" />
      <span className="article-assistant-fab__long">Une question sur l’article ?</span>
      <span className="article-assistant-fab__short">Question</span>
    </button>
  );
}
