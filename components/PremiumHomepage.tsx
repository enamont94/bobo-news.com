"use client";

import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Clock,
  Mail,
  Menu,
  Play,
  Search,
  TrendingUp,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getAllCategories, getCategoryDefinition } from "@/lib/editorial-taxonomy";
import type { Article, NewsDigest } from "@/types/article";

type MarketAsset = {
  name: string;
  value: string;
  change: string;
  up: boolean;
  points: number[];
};

const MARKETS: MarketAsset[] = [
  { name: "CAC 40", value: "7 823,4", change: "+0,42%", up: true, points: [8, 12, 10, 15, 14, 18, 22, 20] },
  { name: "EUR/USD", value: "1,0812", change: "-0,11%", up: false, points: [22, 20, 18, 19, 15, 14, 12, 10] },
  { name: "BTC", value: "67 420", change: "+2,14%", up: true, points: [9, 11, 14, 13, 18, 20, 21, 24] },
  { name: "Or", value: "2 341", change: "+0,88%", up: true, points: [11, 12, 11, 14, 16, 15, 19, 20] },
];

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Aujourd'hui";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(date);
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Maintenant";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(date);
}

function readingTime(article: Article) {
  return Math.max(2, Math.ceil(`${article.title} ${article.description}`.split(/\s+/).length / 180));
}

function uniqueByImage(articles: Article[]) {
  const seen = new Set<string>();
  return articles.filter((article) => {
    const key = article.image || article.slug;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function SectionIntro({ eyebrow, title, deck }: { eyebrow: string; title: string; deck?: string }) {
  return (
    <div className="border-t border-[#111827] pt-4">
      <p className="font-meta text-[14px] font-[800] uppercase tracking-[0.22em] text-[#2563EB]">{eyebrow}</p>
      <div className="mt-2 grid gap-4 md:grid-cols-[minmax(0,1fr)_360px] md:items-end">
        <h2 className="font-serif text-[32px] font-[400] leading-[1.05] text-[#111827]">{title}</h2>
        {deck ? <p className="text-[18px] leading-8 text-[#6B7280]">{deck}</p> : null}
      </div>
    </div>
  );
}

function CategoryLabel({ article, light = false }: { article: Article; light?: boolean }) {
  const category = getCategoryDefinition(article.category);
  const color = light && category.color === "#0F172A" ? "#D1D5DB" : category.color;
  return (
    <span className="font-meta text-[14px] font-[800] uppercase tracking-[0.18em]" style={{ color: light ? "#F9FAFB" : color }}>
      {category.label}
    </span>
  );
}

function EditorialImage({ article, priority = false, className = "" }: { article: Article; priority?: boolean; className?: string }) {
  const [failed, setFailed] = useState(false);
  const category = getCategoryDefinition(article.category);

  return (
    <div className={`relative overflow-hidden bg-[#E5E7EB] ${className}`} style={{ background: failed ? category.gradient : undefined }}>
      {!failed ? (
        <img
          src={article.image}
          alt=""
          loading={priority ? "eager" : "lazy"}
          onError={() => setFailed(true)}
          className="editorial-image h-full w-full object-cover transition duration-700 group-hover:scale-[1.025]"
        />
      ) : (
        <div className="flex h-full items-center justify-center px-6 text-center font-meta text-[14px] font-[800] uppercase tracking-[0.18em] text-white/72">
          {category.label}
        </div>
      )}
    </div>
  );
}

function PremiumHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const categories = getAllCategories().slice(0, 8);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const today = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <header
      className={[
        "sticky top-0 z-[100] border-b border-[#E5E7EB] transition-all duration-300",
        scrolled ? "bg-[#FAFAF8]/88 shadow-[0_8px_24px_rgba(17,24,39,.06)] backdrop-blur-xl" : "bg-[#FAFAF8]",
      ].join(" ")}
    >
      <div className={`border-b border-[#E5E7EB] transition-all duration-300 ${scrolled ? "h-0 overflow-hidden opacity-0" : "h-9 opacity-100"}`}>
        <div className="mx-auto flex h-9 max-w-[1480px] items-center justify-between px-4 md:px-8">
          <p className="font-meta text-[12px] font-[600] capitalize text-[#6B7280]">{today}</p>
          <nav className="hidden items-center gap-6 font-meta text-[12px] font-[700] text-[#6B7280] md:flex" aria-label="Liens rapides">
            <a href="#newsletter" className="transition hover:text-[#2563EB]">Newsletter</a>
            <Link href="/admin" className="transition hover:text-[#2563EB]">Connexion</Link>
            <Link href="/recherche" className="inline-flex items-center gap-1 transition hover:text-[#2563EB]">
              <Search size={13} />
              Recherche
            </Link>
          </nav>
        </div>
      </div>

      <div className={`mx-auto grid max-w-[1480px] grid-cols-[auto_1fr_auto] items-center gap-4 px-4 transition-all duration-300 md:px-8 ${scrolled ? "h-14" : "h-20"}`}>
        <Link href="/" className="font-serif text-[26px] leading-none text-[#111827] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]">
          BoboNews
        </Link>
        <nav className="hidden justify-center gap-7 lg:flex" aria-label="Navigation principale">
          {categories.map((category) => (
            <Link
              key={category.slug}
              href={`/categories/${category.slug}`}
              className="font-meta text-[13px] font-[800] uppercase tracking-[0.16em] text-[#111827] transition hover:text-[#2563EB]"
            >
              {category.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-2">
          <Link
            href="/recherche"
            aria-label="Rechercher"
            className="hidden h-11 w-11 items-center justify-center text-[#111827] transition hover:text-[#2563EB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB] md:flex"
          >
            <Search size={19} />
          </Link>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center text-[#111827] lg:hidden"
            aria-label={mobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((value) => !value)}
          >
            {mobileOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <nav className="border-t border-[#E5E7EB] bg-[#FAFAF8] px-4 py-4 lg:hidden" aria-label="Navigation mobile">
          <div className="grid gap-1">
            {categories.map((category) => (
              <Link
                key={category.slug}
                href={`/categories/${category.slug}`}
                className="min-h-11 py-3 font-meta text-[15px] font-[800] uppercase tracking-[0.12em] text-[#111827]"
                onClick={() => setMobileOpen(false)}
              >
                {category.label}
              </Link>
            ))}
          </div>
        </nav>
      ) : null}
    </header>
  );
}

function HeroSection({ hero, related }: { hero: Article; related: Article[] }) {
  const { scrollY } = useScroll();
  const imageY = useTransform(scrollY, [0, 700], [0, 56]);

  return (
    <section className="relative min-h-[calc(100vh-56px)] overflow-hidden bg-[#111827] text-white" aria-labelledby="home-hero-title">
      <motion.div className="absolute inset-0 h-[112%]" style={{ y: imageY }}>
        <EditorialImage article={hero} priority className="h-full" />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-[#111827] via-[#111827]/58 to-[#111827]/18" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#111827]/72 via-[#111827]/18 to-transparent" />

      <div className="relative mx-auto grid min-h-[calc(100vh-56px)] max-w-[1480px] items-end gap-12 px-4 pb-16 pt-24 md:px-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-24">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: "easeOut" }}>
          <CategoryLabel article={hero} light />
          <h1 id="home-hero-title" className="mt-4 max-w-[980px] font-serif text-[clamp(44px,7vw,72px)] font-[400] leading-[0.98] text-white">
            {hero.title}
          </h1>
          <p className="mt-6 max-w-[760px] text-[20px] leading-9 text-white/78">{hero.description}</p>
          <div className="mt-8 flex flex-wrap items-center gap-4 font-meta text-[14px] font-[600] text-white/74">
            <span>{formatDate(hero.publishedAt)}</span>
            <span>/</span>
            <span>{readingTime(hero)} min de lecture</span>
            <span>/</span>
            <span>{hero.source}</span>
          </div>
          <Link
            href={`/articles/${hero.slug}`}
            className="mt-8 inline-flex min-h-12 items-center gap-2 bg-white px-6 font-meta text-[14px] font-[800] text-[#111827] transition hover:bg-[#2563EB] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Lire l'article
            <ArrowRight size={16} />
          </Link>
        </motion.div>

        <motion.aside
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.15, ease: "easeOut" }}
          className="border border-white/18 bg-white/10 p-5 backdrop-blur-md"
          aria-label="Actualites importantes"
        >
          <p className="font-meta text-[12px] font-[900] uppercase tracking-[0.22em] text-white/72">A suivre</p>
          <div className="mt-2 divide-y divide-white/14">
            {related.slice(0, 5).map((article) => (
              <Link key={article.id} href={`/articles/${article.slug}`} className="group block py-4">
                <CategoryLabel article={article} light />
                <h2 className="mt-2 text-[17px] font-[800] leading-[1.2] text-white group-hover:text-white/76">{article.title}</h2>
                <p className="mt-2 font-meta text-[13px] text-white/62">{readingTime(article)} min / {article.source}</p>
              </Link>
            ))}
          </div>
        </motion.aside>
      </div>
    </section>
  );
}

function TrendTicker({ topics }: { topics: NewsDigest["trendingTopics"] }) {
  if (topics.length === 0) return null;
  const items = [...topics.slice(0, 12), ...topics.slice(0, 12)];

  return (
    <section className="overflow-hidden border-y border-[#E5E7EB] bg-[#FAFAF8]" aria-label="Tendances editoriales">
      <div className="flex items-center">
        <div className="flex min-h-12 shrink-0 items-center gap-2 border-r border-[#E5E7EB] px-4 md:px-8">
          <TrendingUp size={15} className="text-[#2563EB]" />
          <span className="font-meta text-[12px] font-[900] uppercase tracking-[0.2em] text-[#111827]">Tendances</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden">
          <motion.div
            className="flex min-w-max items-center gap-8 px-8"
            animate={{ x: ["0%", "-50%"] }}
            transition={{ duration: 80, ease: "linear", repeat: Infinity }}
          >
            {items.map((topic, index) => (
              <a key={`${topic.label}-${index}`} href={`#${topic.label.replace(/^#/, "").toLowerCase()}`} className="font-meta text-[14px] font-[700] text-[#6B7280] transition hover:text-[#2563EB]">
                {topic.label} <span className="text-[#111827]">{topic.count}</span>
              </a>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function BreakingStrip({ articles }: { articles: Article[] }) {
  if (articles.length === 0) return null;

  return (
    <section className="mx-auto max-w-[1480px] px-4 py-8 md:px-8" aria-label="Breaking news">
      <div className="grid gap-4 border-y border-[#111827] py-5 md:grid-cols-[180px_1fr]">
        <div>
          <p className="font-meta text-[13px] font-[900] uppercase tracking-[0.22em] text-[#2563EB]">Breaking</p>
          <p className="mt-2 text-[14px] leading-6 text-[#6B7280]">Edition en continu</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {articles.slice(0, 3).map((article) => (
            <Link key={article.id} href={`/articles/${article.slug}`} className="group border-l border-[#E5E7EB] pl-4">
              <CategoryLabel article={article} />
              <h2 className="mt-2 text-[18px] font-[800] leading-[1.2] text-[#111827] group-hover:text-[#2563EB]">{article.title}</h2>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function HorizontalLead({ article }: { article: Article }) {
  return (
    <Link href={`/articles/${article.slug}`} className="group grid border-y border-[#E5E7EB] bg-white md:grid-cols-[1fr_1fr]">
      <EditorialImage article={article} className="aspect-[16/10] md:aspect-auto" />
      <div className="flex flex-col justify-center p-6 md:p-12">
        <CategoryLabel article={article} />
        <h2 className="mt-4 font-serif text-[clamp(32px,4vw,56px)] font-[400] leading-[1.02] text-[#111827] group-hover:text-[#2563EB]">{article.title}</h2>
        <p className="mt-6 text-[20px] leading-9 text-[#6B7280]">{article.description}</p>
      </div>
    </Link>
  );
}

function VerticalStory({ article, size = "small" }: { article: Article; size?: "small" | "large" }) {
  return (
    <Link href={`/articles/${article.slug}`} className="group block border-t border-[#E5E7EB] pt-4">
      <EditorialImage article={article} className={size === "large" ? "aspect-[4/3]" : "aspect-[16/11]"} />
      <div className="pt-4">
        <CategoryLabel article={article} />
        <h3 className={`${size === "large" ? "text-[24px]" : "text-[20px]"} mt-2 font-[850] leading-[1.14] text-[#111827] group-hover:text-[#2563EB]`}>
          {article.title}
        </h3>
        <p className="mt-3 line-clamp-3 text-[16px] leading-7 text-[#6B7280]">{article.description}</p>
      </div>
    </Link>
  );
}

function Ranking({ articles }: { articles: Article[] }) {
  return (
    <section className="bg-[#F3F4F1] py-16 md:py-24">
      <div className="mx-auto max-w-[1480px] px-4 md:px-8">
        <SectionIntro eyebrow="Classement" title="Les sujets qui concentrent l'attention" deck="Un classement editorial, pas un tableau : popularite, contexte et rubrique sont lisibles en une ligne." />
        <div className="mt-8 divide-y divide-[#D8DCE2] border-y border-[#111827]">
          {articles.slice(0, 6).map((article, index) => (
            <Link key={article.id} href={`/articles/${article.slug}`} className="group grid gap-4 py-5 md:grid-cols-[64px_1fr_120px] md:items-center">
              <span className="font-serif text-[40px] leading-none text-[#AEB3BC]">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <CategoryLabel article={article} />
                  <span className="font-meta text-[14px] text-[#6B7280]">{readingTime(article)} min</span>
                </div>
                <h3 className="mt-2 text-[24px] font-[850] leading-[1.18] text-[#111827] group-hover:text-[#2563EB]">{article.title}</h3>
                <p className="mt-2 line-clamp-2 text-[16px] leading-7 text-[#6B7280]">{article.description}</p>
              </div>
              <div className="font-meta text-[13px] font-[800] text-[#2563EB] md:text-right">
                +{Math.max(12, Math.round(article.score / 4))}% lectures
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function AnalysisOpinion({ analysis, opinion }: { analysis: Article; opinion: Article }) {
  return (
    <section className="mx-auto grid max-w-[1480px] gap-8 px-4 py-16 md:px-8 md:py-24 lg:grid-cols-[1.1fr_.9fr]">
      <Link href={`/articles/${analysis.slug}`} className="group flex min-h-[440px] flex-col justify-between bg-[#111827] p-8 text-white md:p-12">
        <div>
          <p className="font-meta text-[14px] font-[900] uppercase tracking-[0.22em] text-[#93C5FD]">Analyse</p>
          <h2 className="mt-5 font-serif text-[clamp(36px,5vw,64px)] font-[400] leading-[1.02] group-hover:text-white/78">{analysis.title}</h2>
        </div>
        <p className="max-w-2xl text-[20px] leading-9 text-white/70">{analysis.description}</p>
      </Link>

      <Link href={`/articles/${opinion.slug}`} className="group flex min-h-[440px] flex-col justify-between border-y border-[#111827] p-8 md:p-12">
        <p className="font-meta text-[14px] font-[900] uppercase tracking-[0.22em] text-[#2563EB]">Opinion</p>
        <h2 className="font-serif text-[clamp(34px,4vw,52px)] font-[400] leading-[1.04] text-[#111827] group-hover:text-[#2563EB]">{opinion.title}</h2>
        <p className="text-[18px] leading-8 text-[#6B7280]">{opinion.description}</p>
      </Link>
    </section>
  );
}

function Timeline({ articles }: { articles: Article[] }) {
  return (
    <section className="mx-auto max-w-[1480px] px-4 py-16 md:px-8 md:py-24">
      <SectionIntro eyebrow="Dernieres actualites" title="La chronologie de l'edition" deck="Les heures sont alignees, les rubriques identifiables, la lecture immediate." />
      <div className="mt-8 border-y border-[#111827]">
        {articles.slice(0, 9).map((article) => {
          const category = getCategoryDefinition(article.category);
          return (
            <Link key={article.id} href={`/articles/${article.slug}`} className="group grid gap-4 border-b border-[#E5E7EB] py-5 last:border-b-0 md:grid-cols-[96px_160px_1fr]">
              <time className="font-meta text-[16px] font-[800] tabular-nums text-[#111827]">{formatTime(article.publishedAt)}</time>
              <span className="font-meta text-[13px] font-[900] uppercase tracking-[0.16em]" style={{ color: category.color }}>{category.label}</span>
              <div>
                <h3 className="text-[20px] font-[850] leading-[1.18] text-[#111827] group-hover:text-[#2563EB]">{article.title}</h3>
                <p className="mt-2 text-[16px] leading-7 text-[#6B7280]">{article.description}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function Sparkline({ points, up }: { points: number[]; up: boolean }) {
  const d = points.map((point, index) => `${index === 0 ? "M" : "L"} ${index * 18} ${32 - point}`).join(" ");
  return (
    <svg viewBox="0 0 126 36" className="h-9 w-32" aria-hidden="true">
      <path d={d} fill="none" stroke={up ? "#047857" : "#B91C1C"} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Markets() {
  return (
    <section className="bg-[#111827] py-16 text-white md:py-24">
      <div className="mx-auto max-w-[1480px] px-4 md:px-8">
        <div className="grid gap-4 border-t border-white/70 pt-4 md:grid-cols-[1fr_360px] md:items-end">
          <div>
            <p className="font-meta text-[14px] font-[900] uppercase tracking-[0.22em] text-[#93C5FD]">Marches</p>
            <h2 className="mt-2 font-serif text-[32px] font-[400] leading-tight">Tableau de bord financier</h2>
          </div>
          <p className="text-[16px] leading-7 text-white/60">Mise a jour indicative. Variation intrajournaliere et lecture rapide des actifs suivis.</p>
        </div>
        <div className="mt-8 grid gap-px bg-white/14 md:grid-cols-4">
          {MARKETS.map((asset) => (
            <article key={asset.name} className="bg-[#111827] p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-meta text-[14px] font-[900] uppercase tracking-[0.18em] text-white/72">{asset.name}</h3>
                  <p className="mt-4 text-[28px] font-[850] tabular-nums text-white">{asset.value}</p>
                </div>
                <span className="font-meta text-[14px] font-[900]" style={{ color: asset.up ? "#34D399" : "#FCA5A5" }}>{asset.change}</span>
              </div>
              <div className="mt-6 flex items-end justify-between gap-4">
                <Sparkline points={asset.points} up={asset.up} />
                <p className="font-meta text-[12px] text-white/48">15 min</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function LiveVideoPodcast({ live, video, podcast }: { live: Article[]; video: Article; podcast: Article }) {
  return (
    <section className="mx-auto grid max-w-[1480px] gap-8 px-4 py-16 md:px-8 md:py-24 lg:grid-cols-[1fr_420px]">
      <div>
        <SectionIntro eyebrow="En direct" title="Ce qui evolue maintenant" />
        <div className="mt-8 border-y border-[#111827]">
          {live.slice(0, 5).map((article) => (
            <Link key={article.id} href={`/articles/${article.slug}`} className="group grid gap-4 border-b border-[#E5E7EB] py-5 last:border-b-0 md:grid-cols-[86px_1fr]">
              <time className="font-meta text-[16px] font-[850] tabular-nums text-[#2563EB]">{formatTime(article.publishedAt)}</time>
              <div>
                <h3 className="text-[20px] font-[850] leading-[1.18] text-[#111827] group-hover:text-[#2563EB]">{article.title}</h3>
                <p className="mt-2 text-[16px] leading-7 text-[#6B7280]">{article.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
      <div className="grid gap-8">
        <Link href={`/articles/${video.slug}`} className="group bg-[#F3F4F1] p-6">
          <div className="relative aspect-video overflow-hidden">
            <EditorialImage article={video} className="h-full" />
            <span className="absolute left-4 top-4 flex h-12 w-12 items-center justify-center bg-white text-[#111827]">
              <Play size={18} fill="currentColor" />
            </span>
          </div>
          <p className="mt-5 font-meta text-[13px] font-[900] uppercase tracking-[0.2em] text-[#2563EB]">Video</p>
          <h3 className="mt-2 text-[24px] font-[850] leading-[1.14] text-[#111827] group-hover:text-[#2563EB]">{video.title}</h3>
        </Link>
        <Link href={`/articles/${podcast.slug}`} className="group border-y border-[#111827] p-6">
          <p className="font-meta text-[13px] font-[900] uppercase tracking-[0.2em] text-[#2563EB]">Podcast</p>
          <h3 className="mt-6 font-serif text-[34px] font-[400] leading-[1.05] text-[#111827] group-hover:text-[#2563EB]">{podcast.title}</h3>
          <p className="mt-5 text-[16px] leading-7 text-[#6B7280]">Une version audio courte pour retenir les enjeux de la journee.</p>
        </Link>
      </div>
    </section>
  );
}

function Newsletter() {
  return (
    <section id="newsletter" className="bg-[#111827] py-20 text-white md:py-32">
      <div className="mx-auto grid max-w-[1480px] gap-12 px-4 md:px-8 lg:grid-cols-[1fr_480px] lg:items-center">
        <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45 }}>
          <p className="font-meta text-[14px] font-[900] uppercase tracking-[0.22em] text-[#93C5FD]">Newsletter</p>
          <h2 className="mt-4 max-w-4xl font-serif text-[clamp(42px,6vw,72px)] font-[400] leading-[0.98]">Le briefing premium pour commencer avant le bruit.</h2>
          <p className="mt-6 max-w-2xl text-[20px] leading-9 text-white/68">
            Un email clair, supervise, concis. Les faits, les signaux faibles, les chiffres et les liens sources.
          </p>
        </motion.div>
        <motion.form
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="border border-white/18 bg-white/8 p-6 backdrop-blur-md"
          onSubmit={(event) => event.preventDefault()}
        >
          <label htmlFor="home-newsletter" className="font-meta text-[13px] font-[900] uppercase tracking-[0.18em] text-white/72">Adresse email</label>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
            <input
              id="home-newsletter"
              type="email"
              required
              placeholder="prenom@entreprise.com"
              className="min-h-12 border border-white/18 bg-white px-4 text-[16px] text-[#111827] outline-none placeholder:text-[#6B7280] focus:border-[#93C5FD]"
            />
            <button type="submit" className="min-h-12 bg-[#2563EB] px-6 font-meta text-[14px] font-[900] text-white transition hover:bg-white hover:text-[#111827]">
              S'inscrire
            </button>
          </div>
          <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/14 pt-5">
            {["6h30", "8 min", "0 bruit"].map((item) => (
              <div key={item}>
                <p className="text-[24px] font-[850] text-white">{item}</p>
                <p className="mt-1 font-meta text-[11px] uppercase tracking-[0.16em] text-white/46">format</p>
              </div>
            ))}
          </div>
        </motion.form>
      </div>
    </section>
  );
}

function EcosystemFooter() {
  const columns = [
    {
      title: "Produits",
      links: ["Application mobile", "Newsletter", "Flux RSS", "Podcast", "Archives"],
    },
    {
      title: "Entreprise",
      links: ["Presse", "Publicite", "Carrieres", "Contact", "Mentions legales"],
    },
    {
      title: "Plateforme",
      links: ["API", "Documentation", "Google News", "Sources", "Confidentialite"],
    },
  ];

  return (
    <footer className="border-t border-[#E5E7EB] bg-[#FAFAF8]">
      <div className="mx-auto max-w-[1480px] px-4 py-16 md:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_repeat(3,1fr)]">
          <div>
            <Link href="/" className="font-serif text-[32px] text-[#111827]">BoboNews</Link>
            <p className="mt-5 max-w-sm text-[16px] leading-8 text-[#6B7280]">
              Media numerique premium, construit pour lire vite sans sacrifier la confiance editoriale.
            </p>
          </div>
          {columns.map((column) => (
            <div key={column.title}>
              <h3 className="font-meta text-[13px] font-[900] uppercase tracking-[0.2em] text-[#111827]">{column.title}</h3>
              <ul className="mt-5 space-y-3">
                {column.links.map((label) => (
                  <li key={label}>
                    <Link href={label === "Contact" ? "/contact" : label === "Flux RSS" ? "/rss.xml" : "#"} className="text-[15px] font-[650] text-[#6B7280] transition hover:text-[#2563EB]">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-16 flex flex-col gap-4 border-t border-[#E5E7EB] pt-6 font-meta text-[13px] text-[#6B7280] md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Bobo News. Tous droits reserves.</p>
          <p>Edition supervisee / Sources conservees / IA assistee</p>
        </div>
      </div>
    </footer>
  );
}

export function PremiumHomepage({ digest }: { digest: NewsDigest }) {
  const hero = digest.hero;
  const articles = useMemo(() => uniqueByImage(digest.articles), [digest.articles]);
  const pool = hero ? articles.filter((article) => article.id !== hero.id) : articles;

  if (!hero) {
    return (
      <>
        <PremiumHeader />
        <main id="main-content" className="flex min-h-screen items-center justify-center bg-[#FAFAF8] px-4">
          <div className="max-w-xl text-center">
            <p className="font-meta text-[14px] font-[900] uppercase tracking-[0.22em] text-[#2563EB]">Edition indisponible</p>
            <h1 className="mt-4 font-serif text-[56px] leading-none text-[#111827]">Aucune actualite a afficher</h1>
            <p className="mt-6 text-[18px] leading-8 text-[#6B7280]">Le flux d'actualite ne renvoie aucun article pour le moment.</p>
          </div>
        </main>
        <EcosystemFooter />
      </>
    );
  }

  const lead = pool[0] ?? hero;
  const vertical = pool.slice(1, 4);
  const ranking = pool.slice(4, 12);
  const analysis = pool[12] ?? pool[1] ?? hero;
  const opinion = pool[13] ?? pool[2] ?? hero;
  const timeline = digest.latest.length > 0 ? uniqueByImage(digest.latest) : pool;
  const live = digest.breaking.length > 0 ? uniqueByImage(digest.breaking) : timeline;
  const video = pool[14] ?? pool[3] ?? hero;
  const podcast = pool[15] ?? pool[4] ?? hero;

  return (
    <>
      <PremiumHeader />
      <main id="main-content" className="bg-[#FAFAF8]">
        {digest.fromCache ? (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center font-meta text-[13px] font-[700] text-amber-800" role="status">
            Flux temporairement inaccessible - derniere edition affichee.
          </div>
        ) : null}
        <HeroSection hero={hero} related={pool.slice(0, 5)} />
        <TrendTicker topics={digest.trendingTopics} />
        <BreakingStrip articles={digest.breaking} />

        <section className="mx-auto max-w-[1480px] px-4 py-16 md:px-8 md:py-24">
          <SectionIntro eyebrow="Grand angle" title="Le fait qui donne le ton" deck="Une lecture longue, visuelle et contextualisee pour ouvrir l'edition." />
          <div className="mt-8">
            <HorizontalLead article={lead} />
          </div>
        </section>

        <section className="mx-auto grid max-w-[1480px] gap-8 px-4 pb-16 md:grid-cols-3 md:px-8 md:pb-24">
          {vertical.map((article, index) => (
            <VerticalStory key={article.id} article={article} size={index === 0 ? "large" : "small"} />
          ))}
        </section>

        <Ranking articles={ranking.length > 0 ? ranking : pool} />
        <AnalysisOpinion analysis={analysis} opinion={opinion} />
        <Timeline articles={timeline} />
        <Markets />
        <LiveVideoPodcast live={live} video={video} podcast={podcast} />
        <Newsletter />
      </main>
      <EcosystemFooter />
    </>
  );
}
