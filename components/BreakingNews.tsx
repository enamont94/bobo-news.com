"use client";

import { motion } from "framer-motion";
import type { Article } from "@/types/article";

export function BreakingNews({ articles }: { articles: Article[] }) {
  if (articles.length === 0) return null;

  return (
    <section className="overflow-hidden border-y border-[#111827] bg-[#111827] text-white" aria-label="Dernières nouvelles">
      <div className="flex items-center">
        <strong className="shrink-0 bg-[#D97706] px-4 py-3 text-xs font-black tracking-[0.22em]">BREAKING</strong>
        <motion.div
          className="flex min-w-max gap-8 px-6 text-sm font-semibold"
          animate={{ x: ["0%", "-50%"] }}
          transition={{ duration: 34, ease: "linear", repeat: Infinity }}
        >
          {[...articles, ...articles].map((article, index) => (
            <a className="py-3 hover:text-[#FBBF24] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]" href={article.link} key={`${article.id}-${index}`} target="_blank" rel="noreferrer">
              {article.title}
            </a>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
