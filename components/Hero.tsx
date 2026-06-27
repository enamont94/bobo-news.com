"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import type { Article } from "@/types/article";

export function Hero({ article }: { article: Article }) {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 420], [0, 28]);

  return (
    <section className="grid gap-8 border-b border-[#111827] pb-8 lg:grid-cols-[1.15fr_0.85fr]" aria-labelledby="hero-title">
      <motion.a
        className="group relative min-h-[420px] overflow-hidden bg-[#111827] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706]"
        href={article.link}
        target="_blank"
        rel="noreferrer"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
      >
        <motion.img alt={article.title} className="absolute inset-0 h-full w-full object-cover opacity-80 transition duration-700 group-hover:scale-105" src={article.image} style={{ y }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 space-y-4 p-6 text-white md:p-8">
          <div className="flex flex-wrap gap-3 text-xs font-black uppercase tracking-[0.2em]">
            <span className="bg-[#D97706] px-3 py-1 text-white">{article.category}</span>
            <span>{article.source}</span>
          </div>
          <h1 id="hero-title" className="max-w-4xl text-4xl font-black leading-[0.95] md:text-6xl">
            {article.title}
          </h1>
        </div>
      </motion.a>
      <motion.div className="flex flex-col justify-between gap-8 py-1" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.55, delay: 0.08 }}>
        <div className="space-y-5">
          <p className="text-sm font-black uppercase tracking-[0.26em] text-[#D97706]">À la une</p>
          <p className="text-xl leading-8 text-[#374151] md:text-2xl">{article.description}</p>
        </div>
        <div className="space-y-6 border-t border-[#E5E7EB] pt-6">
          <div className="flex flex-wrap gap-4 text-sm font-semibold text-[#6B7280]">
            <time dateTime={article.publishedAt}>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(article.publishedAt))}</time>
            <span>{article.source}</span>
          </div>
          <a className="inline-flex min-h-11 items-center bg-[#111827] px-5 text-sm font-black uppercase tracking-[0.16em] text-white transition hover:bg-[#D97706] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706]" href={article.link} target="_blank" rel="noreferrer">
            Lire l'article
          </a>
        </div>
      </motion.div>
    </section>
  );
}
