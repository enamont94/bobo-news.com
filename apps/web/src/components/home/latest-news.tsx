import Link from "next/link";
import { ArticleMeta } from "@/components/article/article-meta";
import { EditorialBadge } from "@/components/article/editorial-badge";
import { ArticleImage } from "@/components/media/article-image";
import { SectionHeader } from "@/components/ui/section-header";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";

type LatestNewsProps = {
  articles: Article[];
};

export function LatestNews({ articles }: LatestNewsProps) {
  return (
    <section>
      <SectionHeader title="À suivre" />
      <div className="divide-y divide-neutral-200 border-y border-neutral-200">
        {articles.map((article) => (
          <article key={article.id} className="article-thumb-row grid grid-cols-[56px_minmax(0,1fr)] gap-2 py-3 sm:grid-cols-[72px_minmax(0,1fr)] sm:gap-4 sm:py-4">
            <ArticleImage
              src={article.imageUrl}
              alt={article.imageAlt ?? article.title}
              category={article.category}
              imageKind={article.imageKind}
              imageCredit={article.imageCredit}
              imageSource={article.imageSource}
              ratio="thumbnail"
              id={article.id}
              slug={article.slug}
              title={article.title}
              tags={article.tags}
              className="aspect-square min-h-0"
            />
            <div className="min-w-0">
              <div className="mb-2">
                <EditorialBadge badge={article.badge} compact />
              </div>
              <Link href={routes.article(article.slug)} className="group">
                <h3 className="text-sm font-semibold leading-snug text-neutral-950 group-hover:underline">{article.title}</h3>
              </Link>
              <p className="mt-1 line-clamp-1 text-sm leading-6 text-neutral-600">{article.excerpt}</p>
              <div className="mt-2">
                <ArticleMeta article={article} />
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
