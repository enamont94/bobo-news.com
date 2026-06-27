"use client";

import { motion } from "framer-motion";
import type { Article } from "@/types/article";

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "À l'instant";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(date);
}

export function NewsCard({ article, priority = false }: { article: Article; priority?: boolean }) {
  return (
    <motion.article
      className="group overflow-hidden border border-[#E5E7EB] bg-white transition-colors hover:border-[#D97706]/50"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      whileHover={{ y: -4 }}
    >
      <a className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706]" href={article.link} target="_blank" rel="noreferrer">
        <div className="aspect-[16/10] overflow-hidden bg-[#E5E7EB]">
          <img
            alt={article.title}
            className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
            loading={priority ? "eager" : "lazy"}
            src={article.image}
          />
        </div>
        <div className="space-y-3 p-5">
          <div className="flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[#D97706]">
            <span>{article.category}</span>
            <time className="text-[#6B7280]" dateTime={article.publishedAt}>
              {formatTime(article.publishedAt)}
            </time>
          </div>
          <h3 className="text-xl font-black leading-tight text-[#111827] group-hover:text-[#92400E]">{article.title}</h3>
          <p className="line-clamp-3 text-sm leading-6 text-[#4B5563]">{article.description}</p>
          <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-xs font-semibold text-[#6B7280]">
            <span>{article.source}</span>
            <span>Lire l'article</span>
          </div>
        </div>
      </a>
    </motion.article>
  );
}

export function NewsCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden border border-[#E5E7EB] bg-white" aria-hidden="true">
      <div className="aspect-[16/10] bg-[#E5E7EB]" />
      <div className="space-y-4 p-5">
        <div className="h-3 w-24 bg-[#E5E7EB]" />
        <div className="h-6 w-4/5 bg-[#E5E7EB]" />
        <div className="h-4 w-full bg-[#E5E7EB]" />
        <div className="h-4 w-2/3 bg-[#E5E7EB]" />
      </div>
    </div>
  );
}
