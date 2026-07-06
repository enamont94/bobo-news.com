import Link from "next/link";
import { EditorialBadge } from "@/components/article/editorial-badge";
import { SectionHeader } from "@/components/ui/section-header";
import { categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";

type TimelineFeedProps = {
  articles: Article[];
};

export function TimelineFeed({ articles }: TimelineFeedProps) {
  return (
    <section>
      <SectionHeader title="En continu" />
      <ol className="space-y-4">
        {articles.map((article) => {
          const category = categories.find((item) => item.slug === article.category)?.label.toUpperCase() ?? article.category;
          const time = article.publishedAt
            ? new Intl.DateTimeFormat("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Europe/Paris",
              }).format(new Date(article.publishedAt))
            : "--:--";

          return (
            <li key={article.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 sm:grid-cols-[3.75rem_minmax(0,1fr)] sm:gap-4">
              <time className="mt-0.5 text-[var(--text-xs)] font-semibold tabular-nums text-neutral-700">{time}</time>
              <div className="min-w-0 border-l border-neutral-200 pl-3 sm:pl-4">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="text-[var(--text-xs)] font-semibold uppercase text-neutral-600">{category}</span>
                  <EditorialBadge badge={article.badge} compact />
                </div>
                <Link href={routes.article(article.slug)} className="group">
                  <h3 className="text-sm font-semibold leading-snug text-neutral-950 group-hover:underline">{article.title}</h3>
                </Link>
                <p className="mt-1 line-clamp-1 text-[var(--text-sm)] leading-6 text-neutral-600">{article.excerpt}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
