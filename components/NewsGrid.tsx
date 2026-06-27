import { Layers } from "lucide-react";
import { NewsCard, NewsCardSkeleton } from "@/components/NewsCard";
import type { Article } from "@/types/article";

export function NewsGrid({ articles }: { articles: Article[] }) {
  if (articles.length === 0) {
    return (
      <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-12 text-center">
        <Layers className="mx-auto mb-4 text-[#E5E7EB]" size={40} />
        <h2 className="text-[20px] font-[800] text-[#0F172A]">Aucun article disponible</h2>
        <p className="mt-2 text-[14px] text-[#94A3B8]">
          Le flux est temporairement vide. La rédaction réessaiera automatiquement.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="top-stories" className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between border-b-2 border-[#0F172A] pb-3">
        <div>
          <p className="text-[11px] font-[800] uppercase tracking-[0.24em] text-[#2563EB]">Sélection</p>
          <h2 id="top-stories" className="mt-0.5 text-[24px] font-[800] text-[#0F172A]">
            Les sujets qui dominent l'actualité
          </h2>
        </div>
      </div>

      {/* Grid */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {articles.slice(0, 12).map((article, i) => (
          <NewsCard article={article} key={article.id} priority={i < 3} />
        ))}
      </div>
    </section>
  );
}

export function NewsGridSkeleton() {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-label="Chargement">
      {Array.from({ length: 6 }, (_, i) => <NewsCardSkeleton key={i} />)}
    </div>
  );
}
