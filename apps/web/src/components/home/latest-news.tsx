import Link from "next/link";
import { ArticleMeta } from "@/components/article/article-meta";
import { ImagePlaceholder } from "@/components/media/image-placeholder";
import { SectionHeader } from "@/components/ui/section-header";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";

type LatestNewsProps = {
  articles: Article[];
};

export function LatestNews({ articles }: LatestNewsProps) {
  return (
    <section>
      <SectionHeader title="Dernières actualités" />
      <div className="divide-y divide-neutral-200 border-y border-neutral-200">
        {articles.map((article) => (
          <article key={article.id} className="grid grid-cols-[72px_1fr] gap-4 py-4">
            <ImagePlaceholder label={article.imageAlt} className="min-h-16" />
            <div>
              <Link href={routes.article(article.slug)} className="group">
                <h3 className="text-sm font-semibold leading-snug text-neutral-950 group-hover:underline">{article.title}</h3>
              </Link>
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
