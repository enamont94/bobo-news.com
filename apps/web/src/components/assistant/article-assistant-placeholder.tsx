import { ArticleAssistant } from "./article-assistant";
import { FloatingArticleAssistantButton } from "./floating-article-assistant-button";
import { isArticleAssistantEnabled } from "@/lib/feature-flags";
import type { CategorySlug } from "@/lib/types";

type ArticleAssistantPlaceholderProps = {
  article: {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    category: CategorySlug;
  };
};

export function ArticleAssistantPlaceholder({ article }: ArticleAssistantPlaceholderProps) {
  // Assistant actif par défaut ; ENABLE_ARTICLE_ASSISTANT=false n'affiche qu'un bouton inerte.
  if (!isArticleAssistantEnabled()) {
    return <FloatingArticleAssistantButton />;
  }

  return <ArticleAssistant article={article} />;
}
