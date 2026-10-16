import { MessageCircle } from "lucide-react";

type FloatingArticleAssistantButtonProps = {
  /** Placeholder inerte (assistant désactivé par feature flag). */
  disabled?: boolean;
};

export function FloatingArticleAssistantButton({ disabled = false }: FloatingArticleAssistantButtonProps) {
  return (
    <aside className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-40 sm:right-5 lg:bottom-5">
      <button
        type="button"
        disabled={disabled}
        aria-disabled={disabled}
        title={disabled ? "Assistant bientôt disponible" : undefined}
        className="touch-target flex max-w-[calc(100vw-2rem)] items-center gap-3 border border-neutral-950 bg-white px-4 py-3 text-sm font-semibold text-neutral-950 shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
        aria-label="Poser une question sur cet article"
      >
        <MessageCircle aria-hidden="true" className="h-5 w-5" />
        <span className="hidden sm:inline">Poser une question sur cet article</span>
        <span className="sm:hidden">Question</span>
      </button>
    </aside>
  );
}
