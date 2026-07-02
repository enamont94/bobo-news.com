import { MessageCircle } from "lucide-react";

export function FloatingArticleAssistantButton() {
  return (
    <aside className="fixed bottom-4 right-4 z-40 sm:bottom-5 sm:right-5">
      <button
        className="touch-target flex max-w-[calc(100vw-2rem)] items-center gap-3 border border-neutral-950 bg-white px-4 py-3 text-sm font-semibold text-neutral-950 shadow-sm"
        aria-label="Poser une question sur cet article"
      >
        <MessageCircle aria-hidden="true" className="h-5 w-5" />
        <span className="hidden sm:inline">Poser une question sur cet article</span>
        <span className="sm:hidden">Question</span>
      </button>
    </aside>
  );
}
