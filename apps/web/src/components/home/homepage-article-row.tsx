import Link from "next/link";
import { Clock3, ArrowUpRight } from "lucide-react";
import { ArticleImage } from "@/components/media/article-image";
import { CategoryBadge } from "@/components/article/category-badge";
import { ContentNatureBadge } from "@/components/article/content-nature-badge";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";

export function HomepageArticleRow({ article, priority = false, variant = "default" }: { article: Article; priority?: boolean; variant?: "default" | "compact" }) {
  return (
    <article className={`homepage-article-row homepage-article-row--${variant} group`}>
      <Link href={routes.article(article.slug)} className="homepage-article-row__media" aria-label={`Lire : ${article.title}`}>
        <ArticleImage
          src={article.imageUrl}
          alt={article.imageAlt ?? article.title}
          category={article.category}
          imageKind={article.imageKind}
          imageCredit={article.imageCredit}
          imageSource={article.imageSource}
          ratio="featured"
          priority={priority}
          id={article.id}
          slug={article.slug}
          title={article.title}
          tags={article.tags}
          className="homepage-article-row__image"
        />
      </Link>
      <div className="homepage-article-row__content">
        <div className="homepage-article-row__topline"><CategoryBadge category={article.category} /><ContentNatureBadge title={article.title} tags={article.tags} badge={article.badge} /><span>{formatDate(article.publishedAt)}</span></div>
        <Link href={routes.article(article.slug)} className="homepage-article-row__title-link"><h2>{article.title}</h2></Link>
        <p className="homepage-article-row__excerpt">{article.excerpt}</p>
        <div className="homepage-article-row__meta"><span>Par la rédaction Bobo News</span><span className="homepage-article-row__reading"><Clock3 aria-hidden="true" /> {article.readingTime} min de lecture</span><ArrowUpRight className="homepage-article-row__arrow" aria-hidden="true" /></div>
      </div>
    </article>
  );
}

function formatDate(value?: string) {
  if (!value) return "Aujourd’hui";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(date) : "Aujourd’hui";
}
