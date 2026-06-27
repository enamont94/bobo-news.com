"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Clock } from "lucide-react";
import { useState } from "react";
import type { Article } from "@/types/article";

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Aujourd'hui";
  const now = Date.now();
  const diff = now - d.getTime();
  if (diff < 3_600_000) return `Il y a ${Math.max(1, Math.floor(diff / 60_000))} min`;
  if (diff < 86_400_000) return `Il y a ${Math.floor(diff / 3_600_000)} h`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(d);
}

function readingTime(text: string) {
  return Math.max(2, Math.ceil(text.trim().split(/\s+/).length / 200));
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string; accent: string }> = {
  France:        { bg: "#EFF6FF", text: "#2563EB", accent: "#2563EB" },
  International: { bg: "#F1F5F9", text: "#0F172A", accent: "#0F172A" },
  Tech:          { bg: "#F5F3FF", text: "#7C3AED", accent: "#7C3AED" },
  Sport:         { bg: "#ECFDF5", text: "#059669", accent: "#059669" },
  Politique:     { bg: "#FEF2F2", text: "#DC2626", accent: "#DC2626" },
  Science:       { bg: "#F0F9FF", text: "#0891B2", accent: "#0891B2" },
  Culture:       { bg: "#FDF2F8", text: "#BE185D", accent: "#BE185D" },
};

const CATEGORY_GRADIENTS: Record<string, string> = {
  France:        "linear-gradient(135deg,#1e3a8a 0%,#2563eb 100%)",
  International: "linear-gradient(135deg,#0f172a 0%,#334155 100%)",
  Tech:          "linear-gradient(135deg,#4c1d95 0%,#7c3aed 100%)",
  Sport:         "linear-gradient(135deg,#064e3b 0%,#059669 100%)",
  Politique:     "linear-gradient(135deg,#7f1d1d 0%,#dc2626 100%)",
  Science:       "linear-gradient(135deg,#0c4a6e 0%,#0891b2 100%)",
  Culture:       "linear-gradient(135deg,#831843 0%,#be185d 100%)",
};

export function NewsCard({ article, priority = false }: { article: Article; priority?: boolean }) {
  const tone = CATEGORY_COLORS[article.category] ?? { bg: "#EFF6FF", text: "#2563EB", accent: "#2563EB" };
  const gradient = CATEGORY_GRADIENTS[article.category] ?? CATEGORY_GRADIENTS.France;
  const mins = readingTime(article.description);
  const [imgError, setImgError] = useState(false);

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="group overflow-hidden rounded-[18px] border border-[#E5E7EB] bg-white shadow-[0_2px_8px_rgba(15,23,42,.04)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,.10)]"
    >
      <Link
        href={`/articles/${article.slug}`}
        className="block min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
      >
        {/* Image */}
        <div className="relative aspect-[16/10] overflow-hidden" style={{ background: imgError ? gradient : "#F1F5F9" }}>
          {!imgError && (
            <img
              src={article.image}
              alt={article.title}
              loading={priority ? "eager" : "lazy"}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              onError={() => setImgError(true)}
            />
          )}
          {imgError && (
            <div className="flex h-full items-center justify-center">
              <span className="text-[13px] font-[800] uppercase tracking-[0.2em] text-white/60">{article.category}</span>
            </div>
          )}
          {/* Category accent bar */}
          <div
            className="absolute bottom-0 left-0 h-[3px] w-0 transition-all duration-500 group-hover:w-full"
            style={{ background: tone.accent }}
          />
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5">
          {/* Top meta: category + time */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <span
              className="rounded-lg px-2.5 py-1 text-[10px] font-[800] uppercase tracking-[0.16em]"
              style={{ background: tone.bg, color: tone.text }}
            >
              {article.category}
            </span>
            <time className="flex items-center gap-1 text-[11px] font-[500] text-[#94A3B8]" dateTime={article.publishedAt}>
              <Clock size={10} />
              {formatDate(article.publishedAt)}
            </time>
          </div>

          {/* Title */}
          <h3 className="mb-2.5 text-[clamp(15px,1.2vw,17px)] font-[700] leading-[1.32] text-[#0F172A] transition-colors duration-200 group-hover:text-[#2563EB]">
            {article.title}
          </h3>

          {/* Description */}
          <p className="mb-4 line-clamp-2 text-[clamp(12px,1vw,13.5px)] leading-[1.65] text-[#64748B]">
            {article.description}
          </p>

          {/* Footer: reading time + CTA */}
          <div className="flex items-center justify-between border-t border-[#F1F5F9] pt-3.5">
            <span className="flex items-center gap-1 text-[11px] font-[500] text-[#94A3B8]">
              <BookOpen size={10} />
              {mins} min de lecture
            </span>
            <span
              className="flex items-center gap-1 text-[11px] font-[800] uppercase tracking-[0.1em] opacity-0 transition-all duration-200 group-hover:opacity-100"
              style={{ color: tone.accent }}
            >
              Lire <ArrowUpRight size={12} />
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}

/* Compact horizontal card for sidebar / latest feeds */
export function NewsCardCompact({ article, rank }: { article: Article; rank?: number }) {
  const tone = CATEGORY_COLORS[article.category] ?? { bg: "#EFF6FF", text: "#2563EB", accent: "#2563EB" };

  return (
    <Link
      href={`/articles/${article.slug}`}
      className="group flex min-h-[44px] gap-4 border-t border-[#F1F5F9] py-4 first:border-0 first:pt-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
    >
      {rank !== undefined && (
        <span className="mt-0.5 shrink-0 font-serif text-[22px] font-[400] leading-none text-[#E5E7EB]">
          {String(rank + 1).padStart(2, "0")}
        </span>
      )}
      {rank === undefined && (
        <div className="relative h-[64px] w-[84px] shrink-0 overflow-hidden rounded-xl bg-[#F1F5F9]">
          <img
            src={article.image}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
          />
        </div>
      )}
      <div className="min-w-0">
        <span
          className="text-[10px] font-[800] uppercase tracking-[0.16em]"
          style={{ color: tone.accent }}
        >
          {article.category}
        </span>
        <p className="mt-0.5 line-clamp-2 text-[13px] font-[700] leading-[1.38] text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
          {article.title}
        </p>
        <p className="mt-1 text-[11px] text-[#94A3B8]">
          {formatDate(article.publishedAt)}
        </p>
      </div>
    </Link>
  );
}

export function NewsCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[18px] border border-[#E5E7EB] bg-white" aria-hidden="true">
      <div className="aspect-[16/10] animate-pulse bg-[#F1F5F9]" />
      <div className="space-y-3 p-5">
        <div className="h-3 w-20 animate-pulse rounded-full bg-[#F1F5F9]" />
        <div className="h-5 w-4/5 animate-pulse rounded-lg bg-[#F1F5F9]" />
        <div className="h-5 w-2/3 animate-pulse rounded-lg bg-[#F1F5F9]" />
        <div className="h-4 w-full animate-pulse rounded-lg bg-[#F1F5F9]" />
        <div className="h-4 w-3/4 animate-pulse rounded-lg bg-[#F1F5F9]" />
      </div>
    </div>
  );
}
