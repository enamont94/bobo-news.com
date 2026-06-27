import type { Article } from "@/types/article";

function MiniList({ title, articles }: { title: string; articles: Article[] }) {
  return (
    <section className="border border-[#E5E7EB] bg-white p-5">
      <h2 className="border-b border-[#111827] pb-3 text-sm font-black uppercase tracking-[0.2em] text-[#111827]">{title}</h2>
      <div className="divide-y divide-[#E5E7EB]">
        {articles.slice(0, 5).map((article, index) => (
          <a className="grid grid-cols-[32px_1fr] gap-3 py-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]" href={article.link} key={`${title}-${article.id}`} target="_blank" rel="noreferrer">
            <strong className="font-serif text-2xl leading-none text-[#D97706]">{String(index + 1).padStart(2, "0")}</strong>
            <span className="text-sm font-bold leading-snug text-[#111827] hover:text-[#92400E]">{article.title}</span>
          </a>
        ))}
      </div>
    </section>
  );
}

export function Sidebar({
  mostRead,
  latest,
  trends,
  topSources,
  tags,
}: {
  mostRead: Article[];
  latest: Article[];
  trends: Article[];
  topSources: { source: string; count: number }[];
  tags: { label: string; count: number }[];
}) {
  return (
    <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start" aria-label="Analyse éditoriale">
      <MiniList title="Les plus lus" articles={mostRead} />
      <MiniList title="Les plus récents" articles={latest} />
      <MiniList title="Les tendances" articles={trends} />
      <section className="border border-[#E5E7EB] bg-[#111827] p-5 text-white">
        <h2 className="border-b border-white/20 pb-3 text-sm font-black uppercase tracking-[0.2em]">Top sources</h2>
        <div className="mt-4 space-y-3">
          {topSources.map((item) => (
            <div className="flex items-center justify-between gap-4 text-sm" key={item.source}>
              <span className="font-bold">{item.source}</span>
              <span className="text-[#FBBF24]">{item.count}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="border border-[#E5E7EB] bg-white p-5">
        <h2 className="border-b border-[#111827] pb-3 text-sm font-black uppercase tracking-[0.2em] text-[#111827]">Tags populaires</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {tags.slice(0, 10).map((tag) => (
            <a className="border border-[#E5E7EB] px-3 py-2 text-xs font-black text-[#111827] hover:border-[#D97706] hover:text-[#92400E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]" href={`#${tag.label.slice(1).toLowerCase()}`} key={tag.label}>
              {tag.label}
            </a>
          ))}
        </div>
      </section>
    </aside>
  );
}
