"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import type { Article } from "@/types/article";

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Aujourd'hui";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(d);
}

function readingTime(text: string) {
  return Math.max(2, Math.ceil(text.trim().split(/\s+/).length / 200));
}

const CATEGORY_COLORS: Record<string, string> = {
  France:        "#2563EB",
  International: "#64748B",
  Tech:          "#7C3AED",
  IA:            "#7C3AED",
  Sport:         "#059669",
  Politique:     "#DC2626",
  Science:       "#0891B2",
  Culture:       "#BE185D",
  Économie:      "#D97706",
  Business:      "#0F172A",
  Santé:         "#0891B2",
  Monde:         "#2563EB",
};

function MiniArticle({ article, index }: { article: Article; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, delay: 0.2 + index * 0.08, ease: "easeOut" }}
    >
      <Link
        href={`/articles/${article.slug}`}
        className="group flex gap-4 border-t border-[#F1F5F9] py-4 first:border-0 first:pt-0"
      >
        <div className="relative h-[68px] w-[88px] shrink-0 overflow-hidden rounded-xl bg-[#F1F5F9]">
          <img
            src={article.image}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
          />
        </div>
        <div className="min-w-0">
          <span
            className="text-[10px] font-[800] uppercase tracking-[0.16em]"
            style={{ color: CATEGORY_COLORS[article.category] ?? "#2563EB" }}
          >
            {article.category}
          </span>
          <p className="mt-0.5 line-clamp-2 text-[13px] font-[700] leading-[1.4] text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
            {article.title}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">{formatDate(article.publishedAt)}</p>
        </div>
      </Link>
    </motion.div>
  );
}

export function Hero({
  article,
  relatedArticles = [],
}: {
  article: Article;
  relatedArticles?: Article[];
}) {
  const { scrollY } = useScroll();
  const imgY = useTransform(scrollY, [0, 600], [0, 50]);

  const accentColor = CATEGORY_COLORS[article.category] ?? "#2563EB";
  const mins = readingTime(article.description);

  return (
    <motion.section
      className="grid gap-5 lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_380px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      aria-labelledby="hero-title"
    >
      {/* ── Main image block ─────────────────────────────────── */}
      <Link
        href={`/articles/${article.slug}`}
        className="group relative block overflow-hidden rounded-[20px] bg-[#0F172A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
        style={{ aspectRatio: "16/10" }}
      >
        {/* Parallax image */}
        <motion.img
          src={article.image}
          alt={article.title}
          className="absolute inset-0 h-[110%] w-full object-cover opacity-80 transition-opacity duration-700 group-hover:opacity-90"
          style={{ y: imgY, top: "-5%" }}
          loading="eager"
        />

        {/* Multi-stop gradient for max legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/40 via-50% to-black/10" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-transparent to-transparent" />

        {/* Top bar: category + source */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-7 pt-6">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-[800] uppercase tracking-[0.18em] text-white"
            style={{ backgroundColor: accentColor }}
          >
            {article.category}
          </span>
          <span className="rounded-full bg-black/40 px-3 py-1 text-[11px] font-[600] text-white/70 backdrop-blur-sm">
            {article.source}
          </span>
        </div>

        {/* Bottom content */}
        <div className="absolute inset-x-0 bottom-0 px-7 pb-7 md:px-9 md:pb-9">
          {/* Meta row */}
          <div className="mb-3 flex items-center gap-4 text-[12px] font-[500] text-white/60">
            <span className="flex items-center gap-1.5">
              <Clock size={11} />
              {formatDate(article.publishedAt)}
            </span>
            <span className="flex items-center gap-1.5">
              <BookOpen size={11} />
              {mins} min de lecture
            </span>
          </div>

          {/* Title */}
          <h1
            id="hero-title"
            className="max-w-[760px] text-[clamp(26px,3.5vw,52px)] font-[800] leading-[1.04] tracking-[-0.02em] text-white"
          >
            {article.title}
          </h1>

          {/* Read button */}
          <div className="mt-5 flex items-center gap-3">
            <span className="group/btn inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-[13px] font-[700] text-white backdrop-blur-sm transition hover:bg-white hover:text-[#0F172A]">
              Lire l'article
              <ArrowRight size={14} className="transition-transform group-hover/btn:translate-x-0.5" />
            </span>
          </div>
        </div>

        {/* Hover shimmer */}
        <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100"
          style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.03) 0%, transparent 60%)" }}
        />
      </Link>

      {/* ── Side panel ────────────────────────────────────────── */}
      <motion.div
        className="flex flex-col gap-5"
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.55, delay: 0.12, ease: "easeOut" }}
      >
        {/* À la une card */}
        <div className="flex-1 rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_2px_12px_rgba(15,23,42,.05)]">
          <p className="mb-3 text-[10px] font-[800] uppercase tracking-[0.3em] text-[#2563EB]">
            À la une
          </p>
          <p className="text-[15px] font-[400] leading-[1.75] text-[#334155]">
            {article.description}
          </p>

          {/* Trust signals */}
          <div className="mt-5 flex flex-wrap gap-2">
            {[
              { icon: <Clock size={11} />, label: formatDate(article.publishedAt) },
              { icon: <BookOpen size={11} />, label: `${mins} min` },
            ].map(({ icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-[600] text-[#475569]"
              >
                {icon}
                {label}
              </span>
            ))}
          </div>

          <Link
            href={`/articles/${article.slug}`}
            className="group mt-5 flex h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] text-[13px] font-[700] text-white transition hover:bg-[#2563EB]"
          >
            Lire l'article complet
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Related mini articles */}
        {relatedArticles.length > 0 && (
          <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,.05)]">
            <p className="mb-3 text-[10px] font-[800] uppercase tracking-[0.26em] text-[#94A3B8]">
              À lire aussi
            </p>
            {relatedArticles.slice(0, 3).map((a, i) => (
              <MiniArticle key={a.id} article={a} index={i} />
            ))}
          </div>
        )}
      </motion.div>
    </motion.section>
  );
}
