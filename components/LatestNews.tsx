import { ArrowUpRight, Radio } from "lucide-react";
import type { Article } from "@/types/article";

function fmt(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "--:--";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(d);
}

export function LatestNews({ articles }: { articles: Article[] }) {
  return (
    <section id="latest" aria-labelledby="latest-heading" className="space-y-5">
      {/* Header */}
      <div className="flex items-end justify-between border-b-2 border-[#0F172A] pb-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-[800] uppercase tracking-[0.24em] text-[#2563EB]">
            <Radio size={12} className="animate-pulse" />
            Live wire
          </div>
          <h2 id="latest-heading" className="mt-0.5 text-[24px] font-[800] text-[#0F172A]">
            Dernières actualités
          </h2>
        </div>
      </div>

      {/* Feed */}
      <div className="overflow-hidden rounded-[18px] border border-[#E5E7EB] bg-white shadow-[0_2px_8px_rgba(15,23,42,.04)]">
        {articles.slice(0, 14).map((article, i) => (
          <a
            key={article.id}
            href={article.link}
            target="_blank"
            rel="noreferrer"
            className="group grid grid-cols-[56px_1fr] gap-4 border-b border-[#F1F5F9] p-4 transition-colors last:border-0 hover:bg-[#F8FAFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB] md:grid-cols-[56px_100px_1fr_auto]"
          >
            <time className="self-start pt-0.5 text-[13px] font-[800] tabular-nums text-[#2563EB]" dateTime={article.publishedAt}>
              {fmt(article.publishedAt)}
            </time>
            <span className="hidden self-start pt-0.5 text-[11px] font-[700] uppercase tracking-[0.12em] text-[#94A3B8] md:block">
              {article.source}
            </span>
            <span className="font-[600] leading-snug text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
              {article.title}
            </span>
            <ArrowUpRight
              size={15}
              className="hidden shrink-0 self-start text-[#E5E7EB] opacity-0 transition-opacity group-hover:opacity-100 md:block"
            />
          </a>
        ))}
      </div>
    </section>
  );
}
