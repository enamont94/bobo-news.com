"use client";

import Link from "next/link";
import { BarChart2, Clock, Flame, Hash, Mail, TrendingUp } from "lucide-react";
import { NewsCardCompact } from "@/components/NewsCard";
import type { Article } from "@/types/article";

function SideSection({
  title,
  icon,
  children,
  accent = "#2563EB",
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  accent?: string;
}) {
  return (
    <section className="border-t border-[#111111] py-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span style={{ color: accent }}>{icon}</span>
        <h2 className="font-meta text-[12px] font-[800] uppercase tracking-[0.22em] text-[#111111]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function RankedList({ articles }: { articles: Article[] }) {
  return (
    <ol>
      {articles.slice(0, 5).map((article, index) => (
        <li key={`${article.id}-${index}`}>
          <NewsCardCompact article={article} rank={index} />
        </li>
      ))}
    </ol>
  );
}

const MARKET_DATA = [
  { label: "CAC 40", value: "7 823", change: "+0.42%", up: true },
  { label: "EUR/USD", value: "1.0812", change: "-0.11%", up: false },
  { label: "Or", value: "2 341 $", change: "+0.88%", up: true },
  { label: "BTC", value: "67 420 $", change: "+2.14%", up: true },
];

function MarketData() {
  return (
    <SideSection title="Marches" icon={<TrendingUp size={14} />} accent="#059669">
      <div className="divide-y divide-[#EAE6DE]">
        {MARKET_DATA.map((item) => (
          <div key={item.label} className="flex items-center justify-between py-2.5">
            <span className="text-[13px] font-[650] text-[#555]">{item.label}</span>
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-[800] text-[#111111]">{item.value}</span>
              <span className="text-[12px] font-[800]" style={{ color: item.up ? "#059669" : "#DC2626" }}>
                {item.change}
              </span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-[#8A8A8A]">Donnees indicatives - delai 15 min</p>
    </SideSection>
  );
}

function NewsletterInline() {
  return (
    <section className="bg-[#111111] p-5 text-white">
      <div className="mb-3 flex items-center gap-2">
        <Mail size={14} className="text-[#8AB4FF]" />
        <h2 className="font-meta text-[12px] font-[800] uppercase tracking-[0.22em] text-white">La lettre du jour</h2>
      </div>
      <p className="text-[14px] leading-7 text-white/72">
        L'essentiel de l'actualite, chaque matin, dans une edition courte et supervisee.
      </p>
      <Link
        href="/contact"
        className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center bg-white px-4 text-[13px] font-[800] text-[#111111] transition hover:bg-[#2563EB] hover:text-white"
      >
        Recevoir le brief
      </Link>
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
    <aside className="space-y-5 xl:sticky xl:top-[84px] xl:self-start" aria-label="Contenus editoriaux">
      <SideSection title="Les plus lus" icon={<BarChart2 size={14} />}>
        <RankedList articles={mostRead} />
      </SideSection>

      <MarketData />

      <SideSection title="Dernieres nouvelles" icon={<Clock size={14} />}>
        <RankedList articles={latest} />
      </SideSection>

      {trends.length > 0 && (
        <SideSection title="Tendances" icon={<Flame size={14} />} accent="#DC2626">
          <RankedList articles={trends} />
        </SideSection>
      )}

      {tags.length > 0 && (
        <SideSection title="Tags populaires" icon={<Hash size={14} />}>
          <div className="flex flex-wrap gap-2">
            {tags.slice(0, 14).map((tag) => (
              <a
                key={tag.label}
                href={`#${tag.label.slice(1).toLowerCase()}`}
                className="border border-[#D8D4CC] bg-[#FBFAF7] px-2.5 py-1 text-[12px] font-[700] text-[#555] transition hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                {tag.label}
              </a>
            ))}
          </div>
        </SideSection>
      )}

      <NewsletterInline />

      <div className="border-t border-[#111111] bg-[#F4F1EA] p-5">
        <p className="font-meta text-[12px] font-[800] uppercase tracking-[0.18em] text-[#111111]">Note editoriale</p>
        <p className="mt-3 text-[14px] leading-7 text-[#5F6368]">
          Bobo News agrege, classe et enrichit les signaux d'actualite. Les sources originales restent accessibles.
        </p>
        {topSources.length > 0 && (
          <p className="mt-4 text-[12px] font-[700] text-[#777]">
            Sources suivies : {topSources.slice(0, 3).map((source) => source.source).join(", ")}
          </p>
        )}
      </div>
    </aside>
  );
}
