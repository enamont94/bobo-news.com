import { ArticleAssistant } from "./article-assistant";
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
  return <ArticleAssistant article={article} />;
}
