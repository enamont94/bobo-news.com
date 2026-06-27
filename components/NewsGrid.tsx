import type { Article } from "@/types/article";
import { NewsCard } from "@/components/NewsCard";

export function NewsGrid({ articles }: { articles: Article[] }) {
  if (articles.length === 0) {
    return (
      <section className="border border-[#E5E7EB] bg-white p-10 text-center">
        <h2 className="text-2xl font-black text-[#111827]">Aucun article disponible</h2>
        <p className="mt-3 text-[#6B7280]">Le flux est temporairement vide. La rédaction réessaiera automatiquement.</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="top-stories" className="space-y-5">
      <div className="flex items-end justify-between border-b border-[#111827] pb-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.24em] text-[#D97706]">Sélection</p>
          <h2 id="top-stories" className="text-3xl font-black text-[#111827]">
            Les sujets qui dominent l'actualité
          </h2>
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {articles.slice(0, 12).map((article, index) => (
          <NewsCard article={article} key={article.id} priority={index < 2} />
        ))}
      </div>
    </section>
  );
}
