import type { Article } from "@/types/article";

function hour(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--:--";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(date);
}

export function LatestNews({ articles }: { articles: Article[] }) {
  return (
    <section aria-labelledby="latest-news" className="space-y-4">
      <div className="border-b border-[#111827] pb-3">
        <p className="text-xs font-black uppercase tracking-[0.24em] text-[#D97706]">Live wire</p>
        <h2 id="latest-news" className="text-2xl font-black text-[#111827]">
          Dernières actualités
        </h2>
      </div>
      <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] bg-white">
        {articles.slice(0, 12).map((article) => (
          <a className="grid gap-3 p-4 transition hover:bg-[#FFFBEB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#D97706] md:grid-cols-[70px_110px_1fr]" href={article.link} key={article.id} target="_blank" rel="noreferrer">
            <time className="text-sm font-black text-[#D97706]" dateTime={article.publishedAt}>
              {hour(article.publishedAt)}
            </time>
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#6B7280]">{article.source}</span>
            <span className="font-bold leading-snug text-[#111827]">{article.title}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
