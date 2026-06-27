import { ArrowUpRight, BarChart2, Clock, Flame, Hash } from "lucide-react";
import type { Article } from "@/types/article";

function SideSection({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
      <div className="mb-4 flex items-center gap-2.5 border-b border-[#F1F5F9] pb-3">
        <span className="text-[#2563EB]">{icon}</span>
        <h2 className="text-[13px] font-[800] uppercase tracking-[0.16em] text-[#0F172A]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function RankedList({ articles }: { articles: Article[] }) {
  return (
    <ol className="space-y-0 divide-y divide-[#F1F5F9]">
      {articles.slice(0, 5).map((article, i) => (
        <li key={`${article.id}-${i}`}>
          <a
            href={article.link}
            target="_blank"
            rel="noreferrer"
            className="group flex gap-3.5 py-3.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            <span className="mt-0.5 shrink-0 font-serif text-[22px] font-[400] leading-none text-[#E5E7EB]">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="text-[13px] font-[600] leading-snug text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
              {article.title}
            </span>
          </a>
        </li>
      ))}
    </ol>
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
    <aside className="space-y-5 lg:sticky lg:top-[84px] lg:self-start" aria-label="Contenus éditoriaux">
      {/* Most read */}
      <SideSection title="Les plus lus" icon={<BarChart2 size={16} />}>
        <RankedList articles={mostRead} />
      </SideSection>

      {/* Latest */}
      <SideSection title="Les plus récents" icon={<Clock size={16} />}>
        <RankedList articles={latest} />
      </SideSection>

      {/* Trending */}
      {trends.length > 0 && (
        <SideSection title="Tendances" icon={<Flame size={16} />}>
          <RankedList articles={trends} />
        </SideSection>
      )}

      {/* Top sources */}
      {topSources.length > 0 && (
        <SideSection title="Top sources" icon={<ArrowUpRight size={16} />}>
          <div className="space-y-2.5">
            {topSources.slice(0, 6).map((item) => (
              <div key={item.source} className="flex items-center justify-between gap-3">
                <span className="truncate text-[13px] font-[600] text-[#0F172A]">{item.source}</span>
                <span className="shrink-0 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-[700] text-[#2563EB]">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </SideSection>
      )}

      {/* Tags */}
      {tags.length > 0 && (
        <SideSection title="Tags populaires" icon={<Hash size={16} />}>
          <div className="flex flex-wrap gap-2">
            {tags.slice(0, 12).map((tag) => (
              <a
                key={tag.label}
                href={`#${tag.label.slice(1).toLowerCase()}`}
                className="rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1.5 text-[12px] font-[600] text-[#475569] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              >
                {tag.label}
              </a>
            ))}
          </div>
        </SideSection>
      )}
    </aside>
  );
}
