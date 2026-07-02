import { MessageCircle } from "lucide-react";

export function ArticleAssistantPlaceholder() {
  return (
    <aside className="fixed bottom-5 right-5 z-40">
      <button
        className="flex min-h-12 items-center gap-3 border border-neutral-950 bg-white px-4 py-3 text-sm font-semibold text-neutral-950 shadow-sm"
        aria-label="Pré-emplacement assistant article"
      >
        <MessageCircle aria-hidden="true" className="h-5 w-5" />
        <span className="hidden sm:inline">Comprendre cet article</span>
      </button>
    </aside>
  );
}
