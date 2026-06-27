"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, Clock, Eye } from "lucide-react";
import type { Article } from "@/types/article";

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Aujourd'hui";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(d);
}

const CATEGORY_COLORS: Record<string, string> = {
  France: "#2563EB",
  International: "#0F172A",
  Tech: "#7C3AED",
  Sport: "#059669",
  Politique: "#DC2626",
  Science: "#0891B2",
  Culture: "#BE185D",
};

export function Hero({ article }: { article: Article }) {
  const { scrollY } = useScroll();
  const imgY = useTransform(scrollY, [0, 500], [0, 40]);

  const accentColor = CATEGORY_COLORS[article.category] ?? "#2563EB";

  return (
    <motion.section
      className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: "easeOut" }}
      aria-labelledby="hero-title"
    >
      {/* Hero image */}
      <a
        href={article.link}
        target="_blank"
        rel="noreferrer"
        className="group relative block aspect-[16/10] overflow-hidden rounded-[22px] bg-[#0F172A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
      >
        <motion.img
          src={article.image}
          alt={article.title}
          className="absolute inset-0 h-full w-full object-cover opacity-85 transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          style={{ y: imgY }}
        />
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

        {/* Bottom content */}
        <div className="absolute inset-x-0 bottom-0 space-y-3 p-7 md:p-9">
          {/* Category badge */}
          <div className="flex items-center gap-3">
            <span
              className="inline-block rounded-lg px-2.5 py-1 text-[11px] font-[800] uppercase tracking-[0.18em] text-white"
              style={{ backgroundColor: accentColor }}
            >
              {article.category}
            </span>
            <div className="flex items-center gap-4 text-[12px] font-[500] text-white/60">
              <span className="flex items-center gap-1">
                <Clock size={11} />
                {formatDate(article.publishedAt)}
              </span>
            </div>
          </div>
          <h1
            id="hero-title"
            className="max-w-[720px] text-[clamp(28px,3.8vw,52px)] font-[800] leading-[1.02] text-white"
          >
            {article.title}
          </h1>
        </div>
      </a>

      {/* Side panel */}
      <motion.div
        className="flex flex-col justify-between gap-6 rounded-[22px] border border-[#E5E7EB] bg-white p-7"
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.55, delay: 0.1, ease: "easeOut" }}
      >
        <div className="space-y-5">
          <p className="text-[11px] font-[800] uppercase tracking-[0.26em] text-[#2563EB]">À la une</p>
          <p className="text-[17px] leading-8 text-[#475569]">{article.description}</p>

          <div className="flex flex-wrap gap-3 pt-1">
            <div className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1.5 text-[12px] font-[600] text-[#475569]">
              <Eye size={12} />
              {article.source}
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1.5 text-[12px] font-[600] text-[#475569]">
              <Clock size={12} />
              {formatDate(article.publishedAt)}
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-[#E5E7EB] pt-5">
          <a
            href={article.link}
            target="_blank"
            rel="noreferrer"
            className="group flex h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-5 text-[13px] font-[700] text-white transition hover:bg-[#2563EB]"
          >
            Lire l'article
            <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </a>
        </div>
      </motion.div>
    </motion.section>
  );
}
