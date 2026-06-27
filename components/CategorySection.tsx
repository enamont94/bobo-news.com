import type { Article, NewsCategory } from "@/types/article";
import { NewsCard } from "@/components/NewsCard";

export function CategorySection({ category, articles }: { category: NewsCategory; articles: Article[] }) {
  if (articles.length === 0) return null;

  return (
    <section className="space-y-5" id={category.toLowerCase()} aria-labelledby={`section-${category}`}>
      <div className="flex items-center justify-between border-b border-[#111827] pb-3">
        <h2 id={`section-${category}`} className="text-2xl font-black text-[#111827]">
          {category}
        </h2>
        <span className="text-xs font-black uppercase tracking-[0.18em] text-[#6B7280]">{articles.length} articles</span>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {articles.slice(0, 4).map((article) => (
          <NewsCard article={article} key={article.id} />
        ))}
      </div>
    </section>
  );
}
