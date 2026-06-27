"use client";

import { motion } from "framer-motion";
import { Zap } from "lucide-react";
import type { Article } from "@/types/article";

export function BreakingNews({ articles }: { articles: Article[] }) {
  if (articles.length === 0) return null;

  return (
    <section
      className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#0F172A]"
      aria-label="Dernières nouvelles"
    >
      <div className="flex items-center">
        {/* Label */}
        <div className="flex shrink-0 items-center gap-2 bg-[#2563EB] px-4 py-3">
          <Zap size={13} fill="white" className="text-white" />
          <strong className="text-[11px] font-[800] uppercase tracking-[0.2em] text-white whitespace-nowrap">
            Breaking
          </strong>
        </div>
        {/* Ticker */}
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <motion.div
            className="flex min-w-max gap-10 px-6"
            animate={{ x: ["0%", "-50%"] }}
            transition={{ duration: 36, ease: "linear", repeat: Infinity }}
          >
            {[...articles, ...articles].map((article, i) => (
              <a
                key={`${article.id}-${i}`}
                href={article.link}
                target="_blank"
                rel="noreferrer"
                className="py-3 text-[13px] font-[500] text-white/75 whitespace-nowrap transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              >
                {article.title}
              </a>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
