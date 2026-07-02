import Link from "next/link";
import { SectionHeader } from "@/components/ui/section-header";
import { formatRelativeTime } from "@/lib/utils";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";

type LiveFeedProps = {
  articles: Article[];
};

export function LiveFeed({ articles }: LiveFeedProps) {
  return (
    <section>
      <SectionHeader title="En continu" />
      <ol className="space-y-4">
        {articles.map((article) => (
          <li key={article.id} className="grid grid-cols-[54px_1fr] gap-4">
            <time className="mt-0.5 rounded-full bg-neutral-100 px-2 py-1 text-center text-xs font-semibold text-neutral-700">
              {formatRelativeTime(article.publishedAt).replace("Il y a ", "-")}
            </time>
            <div>
              <Link href={routes.article(article.slug)} className="group">
                <h3 className="text-sm font-semibold leading-snug text-neutral-950 group-hover:underline">{article.title}</h3>
              </Link>
              <p className="mt-1 line-clamp-2 text-sm leading-6 text-neutral-600">{article.excerpt}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
