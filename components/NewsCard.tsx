"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import type { Article } from "@/types/article";

function formatTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "À l'instant";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(d);
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  France:        { bg: "#EFF6FF", text: "#2563EB" },
  International: { bg: "#F1F5F9", text: "#0F172A" },
  Tech:          { bg: "#F5F3FF", text: "#7C3AED" },
  Sport:         { bg: "#ECFDF5", text: "#059669" },
  Politique:     { bg: "#FEF2F2", text: "#DC2626" },
  Science:       { bg: "#F0F9FF", text: "#0891B2" },
  Culture:       { bg: "#FDF2F8", text: "#BE185D" },
};

export function NewsCard({ article, priority = false }: { article: Article; priority?: boolean }) {
  const tone = CATEGORY_COLORS[article.category] ?? { bg: "#EFF6FF", text: "#2563EB" };

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      whileHover={{ y: -3 }}
      className="group overflow-hidden rounded-[18px] border border-[#E5E7EB] bg-white shadow-[0_2px_8px_rgba(15,23,42,.04)] transition-shadow hover:shadow-[0_12px_30px_rgba(15,23,42,.08)]"
    >
      <Link
        href={`/articles/${article.slug}`}
        className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
      >
        {/* Image */}
        <div className="relative aspect-[16/10] overflow-hidden bg-[#F1F5F9]">
          <img
            src={article.image}
            alt={article.title}
            loading={priority ? "eager" : "lazy"}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </div>

        {/* Content */}
        <div className="space-y-3 p-5">
          {/* Meta row */}
          <div className="flex items-center justify-between gap-2">
            <span
              className="rounded-lg px-2.5 py-1 text-[11px] font-[700] uppercase tracking-[0.14em]"
              style={{ background: tone.bg, color: tone.text }}
            >
              {article.category}
            </span>
            <time className="flex items-center gap-1 text-[12px] font-[500] text-[#94A3B8]" dateTime={article.publishedAt}>
              <Clock size={11} />
              {formatTime(article.publishedAt)}
            </time>
          </div>

          {/* Title */}
          <h3 className="text-[17px] font-[700] leading-[1.35] text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
            {article.title}
          </h3>

          {/* Description */}
          <p className="line-clamp-2 text-[14px] leading-6 text-[#475569]">
            {article.description}
          </p>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-[#F1F5F9] pt-3">
            <span className="text-[12px] font-[600] text-[#94A3B8]">{article.source}</span>
            <span className="flex items-center gap-1 text-[12px] font-[700] text-[#2563EB] opacity-0 transition-opacity group-hover:opacity-100">
              Lire <ArrowUpRight size={13} />
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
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
