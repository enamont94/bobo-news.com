import Link from "next/link";
import { ArticleMeta } from "@/components/article/article-meta";
import { CategoryBadge } from "@/components/article/category-badge";
import { EditorialBadge } from "@/components/article/editorial-badge";
import { ArticleImage } from "@/components/media/article-image";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";
import { StoryActions } from "./story-actions";

type Props = { article: Article; variant?: "feature" | "medium" | "compact" | "horizontal"; showExcerpt?: boolean };

export function HomepageStoryCard({ article, variant = "medium", showExcerpt = true }: Props) {
  if (variant === "compact") {
    return (
      <article className="home-story home-story--compact group">
        <div className="home-story__compact-image"><ArticleImage src={article.imageUrl} alt={article.imageAlt ?? article.title} category={article.category} imageKind={article.imageKind} imageCredit={article.imageCredit} imageSource={article.imageSource} ratio="thumbnail" id={article.id} slug={article.slug} title={article.title} tags={article.tags} /></div>
        <div className="min-w-0"><div className="flex items-center gap-2"><CategoryBadge category={article.category} /><EditorialBadge badge={article.badge} compact /></div><Link href={routes.article(article.slug)}><h3 className="home-story__compact-title mt-2">{article.title}</h3></Link><div className="mt-2 flex items-center justify-between gap-2"><ArticleMeta article={article} showCategory={false} /><StoryActions title={article.title} slug={article.slug} /></div></div>
      </article>
    );
  }

  const ratio = variant === "horizontal" ? "related" : variant === "feature" ? "featured" : "card";
  return (
    <article className={`home-story home-story--${variant} group`}>
      <div className="relative overflow-hidden"><ArticleImage src={article.imageUrl} alt={article.imageAlt ?? article.title} category={article.category} imageKind={article.imageKind} imageCredit={article.imageCredit} imageSource={article.imageSource} ratio={ratio} priority={variant === "feature"} id={article.id} slug={article.slug} title={article.title} tags={article.tags} className="home-story__image" /></div>
      <div className="home-story__body"><div className="flex flex-wrap items-center gap-2"><CategoryBadge category={article.category} /><EditorialBadge badge={article.badge} compact /></div><Link href={routes.article(article.slug)}><h2 className="home-story__title">{article.title}</h2></Link>{showExcerpt ? <p className="home-story__excerpt">{article.excerpt}</p> : null}<div className="home-story__meta"><div><ArticleMeta article={article} showCategory={false} /><p className="mt-1 text-xs font-medium text-neutral-500">Par la rédaction de Bobo News</p></div><StoryActions title={article.title} slug={article.slug} /></div></div>
    </article>
  );
}
