"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Clock } from "lucide-react";
import { useState } from "react";
import { getCategoryDefinition } from "@/lib/editorial-taxonomy";
import type { Article } from "@/types/article";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Aujourd'hui";
  const diff = Date.now() - date.getTime();
  if (diff < 3_600_000) return `${Math.max(1, Math.floor(diff / 60_000))} min`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} h`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(date);
}

function readingTime(text: string) {
  return Math.max(2, Math.ceil(text.trim().split(/\s+/).length / 200));
}

export function NewsCard({ article, priority = false }: { article: Article; priority?: boolean }) {
  const category = getCategoryDefinition(article.category);
  const minutes = readingTime(article.description);
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-70px" }}
      transition={{ duration: 0.38, ease: "easeOut" }}
      className="group border-t border-[#D8D4CC] pt-4"
    >
      <Link
        href={`/articles/${article.slug}`}
        className="block min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-[#EDEBE6]" style={{ background: imageFailed ? category.gradient : undefined }}>
          {!imageFailed ? (
            <img
              src={article.image}
              alt={article.title}
              loading={priority ? "eager" : "lazy"}
              className="editorial-image h-full w-full object-cover transition duration-700 group-hover:scale-[1.025]"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-[12px] font-[900] uppercase tracking-[0.2em] text-white/68">
              {category.label}
            </div>
          )}
        </div>

        <div className="pt-4">
          <div className="mb-2 flex items-center justify-between gap-3 text-[13px] font-[650] text-[#6B7280]">
            <span className="uppercase tracking-[0.16em]" style={{ color: category.color }}>
              {category.label}
            </span>
            <time className="inline-flex items-center gap-1" dateTime={article.publishedAt}>
              <Clock size={12} />
              {formatDate(article.publishedAt)}
            </time>
          </div>

          <h3 className="text-[20px] font-[800] leading-[1.16] text-[#111111] transition-colors group-hover:text-[#2563EB]">
            {article.title}
          </h3>
          <p className="mt-3 line-clamp-3 text-[15px] leading-7 text-[#5F6368]">
            {article.description}
          </p>

          <div className="mt-4 flex items-center justify-between border-t border-[#EAE6DE] pt-3 text-[13px] text-[#6B7280]">
            <span className="inline-flex items-center gap-1">
              <BookOpen size={13} />
              {minutes} min
            </span>
            <span className="inline-flex items-center gap-1 font-[800] text-[#2563EB] opacity-0 transition group-hover:opacity-100">
              Lire <ArrowUpRight size={13} />
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}

export function NewsCardCompact({ article, rank }: { article: Article; rank?: number }) {
  const category = getCategoryDefinition(article.category);

  return (
    <Link
      href={`/articles/${article.slug}`}
      className="group grid min-h-[44px] grid-cols-[34px_1fr] gap-3 border-t border-[#EAE6DE] py-4 first:border-0 first:pt-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
    >
      <span className="font-serif text-[24px] leading-none text-[#C8C1B6]">
        {rank !== undefined ? String(rank + 1).padStart(2, "0") : "•"}
      </span>
      <div className="min-w-0">
        <span className="text-[11px] font-[800] uppercase tracking-[0.16em]" style={{ color: category.color }}>
          {category.label}
        </span>
        <p className="mt-1 line-clamp-2 text-[14px] font-[800] leading-[1.28] text-[#111111] transition-colors group-hover:text-[#2563EB]">
          {article.title}
        </p>
        <p className="mt-1 text-[12px] text-[#7A7A7A]">{formatDate(article.publishedAt)}</p>
      </div>
    </Link>
  );
}

export function NewsCardSkeleton() {
  return (
    <div className="border-t border-[#D8D4CC] pt-4" aria-hidden="true">
      <div className="aspect-[16/10] animate-pulse bg-[#EDEBE6]" />
      <div className="space-y-3 pt-4">
        <div className="h-3 w-24 animate-pulse bg-[#EDEBE6]" />
        <div className="h-5 w-5/6 animate-pulse bg-[#EDEBE6]" />
        <div className="h-5 w-2/3 animate-pulse bg-[#EDEBE6]" />
        <div className="h-4 w-full animate-pulse bg-[#EDEBE6]" />
      </div>
    </div>
  );
}
