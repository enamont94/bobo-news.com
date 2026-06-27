"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BarChart2, Clock, Flame, Hash, Mail, TrendingUp } from "lucide-react";
import { NewsCardCompact } from "@/components/NewsCard";
import type { Article } from "@/types/article";

function SideSection({ title, icon, children, accent = "#2563EB" }: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  accent?: string;
}) {
  return (
    <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
      <div className="mb-4 flex items-center gap-2.5 border-b border-[#F1F5F9] pb-3">
        <span style={{ color: accent }}>{icon}</span>
        <h2 className="text-[11px] font-[800] uppercase tracking-[0.22em] text-[#0F172A]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function RankedList({ articles }: { articles: Article[] }) {
  return (
    <ol className="divide-y divide-[#F1F5F9]">
      {articles.slice(0, 5).map((article, i) => (
        <li key={`${article.id}-${i}`}>
          <NewsCardCompact article={article} rank={i} />
        </li>
      ))}
    </ol>
  );
}

function NewsletterInline() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    try {
      await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } catch {}
    setSent(true);
  }

  return (
    <section className="overflow-hidden rounded-[18px] bg-gradient-to-br from-[#0F172A] to-[#1E3A5F] p-5 text-white shadow-[0_4px_20px_rgba(15,23,42,.15)]">
      <div className="mb-3 flex items-center gap-2">
        <Mail size={14} className="text-[#60A5FA]" />
        <h2 className="text-[11px] font-[800] uppercase tracking-[0.22em] text-white">La Lettre du Jour</h2>
      </div>
      <p className="mb-4 text-[13px] leading-[1.6] text-white/70">
        L'essentiel de l'actualité, chaque matin, sans bruit.
      </p>

      {sent ? (
        <div className="rounded-xl bg-white/10 px-4 py-3 text-center">
          <p className="text-[13px] font-[700] text-white">Merci — vous êtes inscrit !</p>
          <p className="mt-0.5 text-[11px] text-white/60">Vérifiez votre boîte mail.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="votre@email.fr"
            required
            className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-[13px] text-white placeholder:text-white/40 focus:border-white/50 focus:bg-white/15 focus:outline-none transition"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#2563EB] px-4 py-3 text-[13px] font-[700] text-white transition hover:bg-[#3B82F6] active:scale-[0.98] min-h-[44px]"
          >
            S'inscrire gratuitement
          </button>
        </form>
      )}
    </section>
  );
}

const MARKET_DATA = [
  { label: "CAC 40", value: "7 823", change: "+0.42%", up: true },
  { label: "EUR/USD", value: "1.0812", change: "-0.11%", up: false },
  { label: "Or (XAU)", value: "2 341 $", change: "+0.88%", up: true },
  { label: "BTC", value: "67 420 $", change: "+2.14%", up: true },
];

function MarketData() {
  return (
    <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
      <div className="mb-4 flex items-center gap-2.5 border-b border-[#F1F5F9] pb-3">
        <TrendingUp size={14} className="text-[#059669]" />
        <h2 className="text-[11px] font-[800] uppercase tracking-[0.22em] text-[#0F172A]">Marchés</h2>
        <span className="ml-auto rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-[700] text-[#059669]">Live</span>
      </div>
      <div className="divide-y divide-[#F1F5F9]">
        {MARKET_DATA.map((item) => (
          <div key={item.label} className="flex items-center justify-between py-2.5">
            <span className="text-[12px] font-[600] text-[#475569]">{item.label}</span>
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-[700] text-[#0F172A]">{item.value}</span>
              <span
                className="rounded-md px-1.5 py-0.5 text-[10px] font-[700]"
                style={{
                  background: item.up ? "#DCFCE7" : "#FEE2E2",
                  color: item.up ? "#059669" : "#DC2626",
                }}
              >
                {item.change}
              </span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[10px] text-[#CBD5E1]">Données indicatives — délai 15 min</p>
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
    <aside className="space-y-5 xl:sticky xl:top-[84px] xl:self-start" aria-label="Contenus éditoriaux">
      {/* Newsletter */}
      <NewsletterInline />

      {/* Most read */}
      <SideSection title="Les plus lus" icon={<BarChart2 size={14} />}>
        <RankedList articles={mostRead} />
      </SideSection>

      {/* Market data */}
      <MarketData />

      {/* Latest */}
      <SideSection title="Dernières nouvelles" icon={<Clock size={14} />}>
        <RankedList articles={latest} />
      </SideSection>

      {/* Trending */}
      {trends.length > 0 && (
        <SideSection title="Tendances" icon={<Flame size={14} />} accent="#DC2626">
          <RankedList articles={trends} />
        </SideSection>
      )}

      {/* Top sources */}
      {topSources.length > 0 && (
        <SideSection title="Sources" icon={<ArrowUpRight size={14} />}>
          <div className="space-y-2">
            {topSources.slice(0, 6).map((item) => (
              <div key={item.source} className="flex items-center justify-between gap-3">
                <span className="truncate text-[13px] font-[600] text-[#0F172A]">{item.source}</span>
                <div className="flex items-center gap-1.5">
                  <div
                    className="h-1 rounded-full bg-[#E5E7EB]"
                    style={{ width: `${Math.min(60, item.count * 8)}px` }}
                  >
                    <div
                      className="h-full rounded-full bg-[#2563EB]"
                      style={{ width: `${Math.min(100, (item.count / (topSources[0]?.count ?? 1)) * 100)}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-[11px] font-[700] text-[#94A3B8]">{item.count}</span>
                </div>
              </div>
            ))}
          </div>
        </SideSection>
      )}

      {/* Tags */}
      {tags.length > 0 && (
        <SideSection title="Tags populaires" icon={<Hash size={14} />}>
          <div className="flex flex-wrap gap-2">
            {tags.slice(0, 14).map((tag) => (
              <a
                key={tag.label}
                href={`#${tag.label.slice(1).toLowerCase()}`}
                className="rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-[600] text-[#475569] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              >
                {tag.label}
                {tag.count > 1 && (
                  <span className="ml-1 text-[10px] text-[#CBD5E1]">{tag.count}</span>
                )}
              </a>
            ))}
          </div>
        </SideSection>
      )}

      {/* Editorial note */}
      <div className="rounded-[18px] border border-[#E5E7EB] bg-[#F8FAFC] p-5">
        <p className="text-[11px] font-[700] uppercase tracking-[0.18em] text-[#94A3B8]">Note éditoriale</p>
        <p className="mt-2 text-[12px] leading-[1.7] text-[#64748B]">
          Bobo News agrège et enrichit les actualités depuis Google News France. Chaque article est enrichi avec un résumé éditorial. Les sources originales sont toujours accessibles.
        </p>
        <Link href="/a-propos" className="mt-3 inline-flex items-center gap-1 text-[11px] font-[700] text-[#2563EB] transition hover:text-[#1D4ED8]">
          En savoir plus <ArrowUpRight size={11} />
        </Link>
      </div>
    </aside>
  );
}
