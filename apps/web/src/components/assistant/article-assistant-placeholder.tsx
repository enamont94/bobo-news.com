import { ArticleAssistant } from "./article-assistant";
import { FloatingArticleAssistantButton } from "./floating-article-assistant-button";
import { isArticleAssistantEnabled } from "@/lib/feature-flags";
import type { ArticleSource, CategorySlug } from "@/lib/types";

type ArticleAssistantPlaceholderProps = {
  article: {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    category: CategorySlug;
    sources?: ArticleSource[];
  };
};

export function ArticleAssistantPlaceholder({ article }: ArticleAssistantPlaceholderProps) {
  // Feature flag : par défaut l'assistant est désactivé (aucun appel API / OpenRouter).
  // On n'affiche alors qu'un bouton placeholder inerte.
  if (!isArticleAssistantEnabled()) {
    return <FloatingArticleAssistantButton disabled />;
  }

  return <ArticleAssistant article={article} />;
}
