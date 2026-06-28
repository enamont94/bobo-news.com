"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Zap } from "lucide-react";
import type { Article } from "@/types/article";

export function BreakingNews({
  articles,
  backgroundImage,
}: {
  articles: Article[];
  backgroundImage?: string;
}) {
  if (articles.length === 0) return null;

  return (
    <section
      className="relative overflow-hidden rounded-xl"
      aria-label="Dernières nouvelles"
      style={{ minHeight: 52 }}
    >
      {/* AI-generated background image */}
      {backgroundImage && (
        <>
          <img
            src={backgroundImage}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover"
            style={{ filter: "brightness(0.35) saturate(1.2)" }}
          />
          {/* Left-to-right gradient for readability */}
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/70" />
        </>
      )}

      {/* Fallback solid bg when no image */}
      {!backgroundImage && (
        <div className="absolute inset-0 bg-[#0F172A]" />
      )}

      {/* Content */}
      <div className="relative flex items-center">
        {/* Breaking label */}
        <div className="flex shrink-0 items-center gap-2 bg-[#2563EB] px-4 py-3.5 self-stretch">
          <Zap size={13} fill="white" className="text-white" />
          <strong className="text-[11px] font-[800] uppercase tracking-[0.2em] text-white whitespace-nowrap">
            En direct
          </strong>
        </div>

        {/* Ticker */}
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <motion.div
            className="flex min-w-max gap-10 px-6"
            animate={{ x: ["0%", "-50%"] }}
            transition={{ duration: 180, ease: "linear", repeat: Infinity }}
          >
            {[...articles, ...articles].map((article, i) => (
              <Link
                key={`${article.id}-${i}`}
                href={`/articles/${article.slug}`}
                className="py-3.5 text-[13px] font-[800] whitespace-nowrap transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                style={{ color: "#ffffff" }}
              >
                {article.title}
              </Link>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
