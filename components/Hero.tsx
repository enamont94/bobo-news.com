"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { getCategoryDefinition } from "@/lib/editorial-taxonomy";
import type { Article } from "@/types/article";

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Aujourd'hui";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(d);
}

function readingTime(text: string) {
  return Math.max(2, Math.ceil(text.trim().split(/\s+/).length / 200));
}

function MiniCard({ article, index }: { article: Article; index: number }) {
  const category = getCategoryDefinition(article.category);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.3 + index * 0.07, ease: "easeOut" }}
    >
      <Link
        href={`/articles/${article.slug}`}
        className="group flex items-start gap-3 border-t border-white/14 py-4 first:border-0 first:pt-0"
      >
        <div className="relative h-[56px] w-[80px] shrink-0 overflow-hidden bg-white/10">
          <img
            src={article.image}
            alt=""
            loading="lazy"
            className="editorial-image h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035]"
          />
        </div>
        <div className="min-w-0">
          <span className="font-meta text-[10px] font-[800] uppercase tracking-[0.16em]" style={{ color: category.color === "#0F172A" ? "#CBD5E1" : category.color }}>
            {category.label}
          </span>
          <p className="mt-0.5 line-clamp-2 text-[13px] font-[700] leading-[1.35] text-white group-hover:text-white">
            {article.title}
          </p>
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
  const imgY = useTransform(scrollY, [0, 700], [0, 60]);
  const textY = useTransform(scrollY, [0, 400], [0, -20]);

  const category = getCategoryDefinition(article.category);
  const accentColor = category.color;
  const mins = readingTime(article.description);

  return (
    <motion.section
      className="relative -mx-4 overflow-hidden bg-[#111111] md:-mx-8"
      style={{ minHeight: "min(86vh, 680px)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.7, ease: "easeOut" }}
      aria-labelledby="hero-title"
    >
      {/* Full-bleed image with parallax */}
      <motion.div
        className="absolute inset-0 h-[115%]"
        style={{ y: imgY, top: "-7.5%" }}
      >
        <img
          src={article.image}
          alt={article.title}
          className="editorial-image h-full w-full object-cover"
          loading="eager"
        />
      </motion.div>

      {/* Gradient overlay — multi-stop for legibility */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/54 via-45% to-black/20" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/56 via-black/10 to-transparent" />

      {/* Category accent bar at bottom */}
      <div className="absolute bottom-0 left-0 right-0 h-[3px]" style={{ background: accentColor }} />

      {/* Content */}
      <motion.div
        className="relative flex h-full min-h-[inherit] flex-col justify-end px-6 pb-10 pt-16 text-white md:px-12 md:pb-14 lg:grid lg:grid-cols-[1fr_320px] lg:gap-10 lg:pb-16"
        style={{ y: textY }}
      >
        {/* Left: Main editorial content */}
        <div className="flex flex-col justify-end">
          {/* Category pill */}
          <motion.div
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="mb-4"
          >
            <span
              className="font-meta inline-flex items-center border border-white/22 px-3 py-1 text-[11px] font-[800] uppercase tracking-[0.2em] text-white"
              style={{ backgroundColor: accentColor }}
            >
              {category.label}
            </span>
          </motion.div>

          {/* Title — Instrument Serif */}
          <motion.h1
            id="hero-title"
            className="max-w-[900px] font-serif text-[clamp(40px,5.4vw,72px)] font-[400] leading-[0.98] text-white"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.15, ease: "easeOut" }}
          >
            {article.title}
          </motion.h1>

          {/* Meta + CTA */}
          <motion.div
            className="mt-6 flex flex-wrap items-center gap-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.3 }}
          >
            <div className="font-meta flex items-center gap-3 text-[14px] font-[500] text-white">
              <span className="flex items-center gap-1.5">
                <Clock size={11} />
                {formatDate(article.publishedAt)}
              </span>
              <span className="text-white/30">·</span>
              <span>{mins} min de lecture</span>
            </div>

            <Link
              href={`/articles/${article.slug}`}
              className="group inline-flex min-h-[44px] items-center gap-2 bg-white px-5 py-2.5 text-[13px] font-[800] text-[#111111] transition hover:bg-[#2563EB] hover:text-white"
            >
              Lire l'article
              <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </motion.div>
        </div>

        {/* Right: Related articles panel */}
        {relatedArticles.length > 0 && (
          <motion.aside
            className="mt-8 border border-white/14 bg-black/22 p-5 backdrop-blur-md lg:mt-0 lg:self-end"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.25, ease: "easeOut" }}
          >
            <p className="mb-3 text-[10px] font-[800] uppercase tracking-[0.28em] text-white">
              À lire aussi
            </p>
            {relatedArticles.slice(0, 3).map((a, i) => (
              <MiniCard key={a.id} article={a} index={i} />
            ))}
          </motion.aside>
        )}
      </motion.div>
    </motion.section>
  );
}
