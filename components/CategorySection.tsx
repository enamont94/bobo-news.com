import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { NewsCard } from "@/components/NewsCard";
import type { Article, NewsCategory } from "@/types/article";

const CATEGORY_COLORS: Record<string, string> = {
  France: "#2563EB",
  International: "#0F172A",
  Tech: "#7C3AED",
  Sport: "#059669",
  Politique: "#DC2626",
  Science: "#0891B2",
  Culture: "#BE185D",
};

export function CategorySection({ category, articles }: { category: NewsCategory; articles: Article[] }) {
  if (articles.length === 0) return null;

  const accent = CATEGORY_COLORS[category] ?? "#2563EB";

  return (
    <section id={category.toLowerCase()} className="space-y-5" aria-labelledby={`section-${category}`}>
      {/* Section header */}
      <div className="flex items-end justify-between" style={{ borderBottom: `2px solid ${accent}`, paddingBottom: "12px" }}>
        <h2 id={`section-${category}`} className="text-[22px] font-[800] text-[#0F172A]">
          {category}
        </h2>
        <div className="flex items-center gap-1.5">
          <Link
            href={`/categories/${category.toLowerCase()}`}
            className="flex items-center gap-1 text-[12px] font-[700] transition hover:opacity-80"
            style={{ color: accent }}
          >
            Voir tout <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {articles.slice(0, 4).map((article) => (
          <NewsCard article={article} key={article.id} />
        ))}
      </div>
    </section>
  );
}
