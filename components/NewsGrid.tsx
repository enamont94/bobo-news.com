"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { BarChart3, Clock, Quote } from "lucide-react";
import { useState } from "react";
import { NewsCardSkeleton } from "@/components/NewsCard";
import { getCategoryDefinition } from "@/lib/editorial-taxonomy";
import type { Article } from "@/types/article";

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(1, Math.floor(diff / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(iso));
}

function EditorialImage({ article, priority = false }: { article: Article; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  const category = getCategoryDefinition(article.category);

  return (
    <div className="relative h-full min-h-[220px] overflow-hidden bg-[#EDEBE6]" style={{ background: failed ? category.gradient : undefined }}>
      {!failed ? (
        <img
          src={article.image}
          alt=""
          loading={priority ? "eager" : "lazy"}
          onError={() => setFailed(true)}
          className="editorial-image h-full w-full object-cover transition duration-700 group-hover:scale-[1.025]"
        />
      ) : (
        <div className="flex h-full items-center justify-center px-6 text-center text-[12px] font-[800] uppercase tracking-[0.22em] text-white/70">
          {category.label}
        </div>
      )}
    </div>
  );
}

function Meta({ article, light = false }: { article: Article; light?: boolean }) {
  const category = getCategoryDefinition(article.category);
  return (
    <div className={`flex flex-wrap items-center gap-2 text-[13px] font-[650] ${light ? "text-white/72" : "text-[#6B7280]"}`}>
      <span className="uppercase tracking-[0.16em]" style={{ color: light ? "#fff" : category.color }}>
        {category.label}
      </span>
      <span aria-hidden="true">/</span>
      <span className="inline-flex items-center gap-1">
        <Clock size={12} />
        {relativeTime(article.publishedAt)}
      </span>
    </div>
  );
}

function SectionHeader({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="border-t border-[#151515] pt-4">
      <p className="text-[12px] font-[800] uppercase tracking-[0.22em] text-[#2563EB]">{kicker}</p>
      <h2 className="mt-1 font-serif text-[clamp(28px,3vw,34px)] font-[400] leading-tight text-[#111111]">
        {title}
      </h2>
    </div>
  );
}

function LeadHorizontal({ article }: { article: Article }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.45, ease: "easeOut" }}
    >
      <Link href={`/articles/${article.slug}`} className="group grid border-y border-[#D8D4CC] bg-[#F8F6F1] md:grid-cols-[1.1fr_.9fr]">
        <EditorialImage article={article} priority />
        <div className="flex min-h-[320px] flex-col justify-center px-6 py-8 md:px-9">
          <Meta article={article} />
          <h3 className="mt-4 font-serif text-[clamp(30px,4vw,48px)] font-[400] leading-[1.02] text-[#111111] group-hover:text-[#2563EB]">
            {article.title}
          </h3>
          <p className="mt-5 max-w-2xl text-[18px] leading-8 text-[#454545]">
            {article.description}
          </p>
        </div>
      </Link>
    </motion.article>
  );
}

function VerticalCard({ article, index }: { article: Article; index: number }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.38, delay: index * 0.04, ease: "easeOut" }}
    >
      <Link href={`/articles/${article.slug}`} className="group block border-t border-[#D8D4CC] pt-4">
        <div className="aspect-[4/3]">
          <EditorialImage article={article} />
        </div>
        <div className="pt-4">
          <Meta article={article} />
          <h3 className="mt-2 text-[20px] font-[800] leading-[1.16] text-[#111111] group-hover:text-[#2563EB]">
            {article.title}
          </h3>
          <p className="mt-3 line-clamp-3 text-[15px] leading-7 text-[#5F6368]">{article.description}</p>
        </div>
      </Link>
    </motion.article>
  );
}

function TextOnlyCard({ article, rank }: { article: Article; rank: number }) {
  const category = getCategoryDefinition(article.category);
  return (
    <Link href={`/articles/${article.slug}`} className="group grid grid-cols-[42px_1fr] gap-4 border-t border-[#D8D4CC] py-5 first:border-t-0">
      <span className="font-serif text-[28px] leading-none text-[#C8C1B6]">{String(rank).padStart(2, "0")}</span>
      <div>
        <p className="text-[12px] font-[800] uppercase tracking-[0.18em]" style={{ color: category.color }}>
          {category.label}
        </p>
        <h3 className="mt-1 text-[18px] font-[800] leading-[1.22] text-[#111111] group-hover:text-[#2563EB]">
          {article.title}
        </h3>
      </div>
    </Link>
  );
}

function AnalysisCard({ article }: { article: Article }) {
  const category = getCategoryDefinition(article.category);
  return (
    <Link
      href={`/articles/${article.slug}`}
      className="group flex min-h-[280px] flex-col justify-between bg-[#111111] p-7 text-white"
    >
      <div>
        <p className="text-[12px] font-[900] uppercase tracking-[0.2em]" style={{ color: category.color === "#0F172A" ? "#93A4B8" : category.color }}>
          Analyse
        </p>
        <h3 className="mt-4 font-serif text-[32px] font-[400] leading-[1.06] group-hover:text-white/82">
          {article.title}
        </h3>
      </div>
      <p className="mt-8 text-[15px] leading-7 text-white/64">{article.description}</p>
    </Link>
  );
}

function QuoteCard({ article }: { article: Article }) {
  return (
    <Link href={`/articles/${article.slug}`} className="group flex min-h-[280px] flex-col justify-between border-y border-[#111111] px-2 py-6">
      <Quote size={22} className="text-[#2563EB]" />
      <h3 className="mt-6 font-serif text-[30px] font-[400] leading-[1.08] text-[#111111] group-hover:text-[#2563EB]">
        {article.title}
      </h3>
      <Meta article={article} />
    </Link>
  );
}

function StatCard({ articles }: { articles: Article[] }) {
  const topics = new Set(articles.map((article) => article.category)).size;
  return (
    <div className="min-h-[220px] bg-[#F1EFE9] p-7">
      <BarChart3 size={22} className="text-[#2563EB]" />
      <p className="mt-8 font-serif text-[52px] leading-none text-[#111111]">{topics}</p>
      <p className="mt-3 text-[13px] font-[800] uppercase tracking-[0.18em] text-[#6B7280]">rubriques actives</p>
      <p className="mt-5 text-[15px] leading-7 text-[#555]">
        Une edition construite par signaux, categories et coherence visuelle.
      </p>
    </div>
  );
}

export function NewsGrid({ articles }: { articles: Article[] }) {
  if (articles.length === 0) {
    return (
      <section className="border border-[#D8D4CC] bg-[#F8F6F1] p-12 text-center">
        <p className="text-[15px] text-[#6B7280]">Aucun article disponible pour le moment.</p>
      </section>
    );
  }

  const [featured, ...rest] = articles;
  const vertical = rest.slice(0, 3);
  const textRanked = rest.slice(3, 8);
  const analysis = rest[8] ?? featured;
  const quote = rest[9] ?? rest[0] ?? featured;
  const more = rest.slice(10, 16);

  return (
    <div className="space-y-16">
      <section className="space-y-6">
        <SectionHeader kicker="Edition" title="Les sujets qui structurent l'actualite" />
        <LeadHorizontal article={featured} />
      </section>

      {vertical.length > 0 && (
        <section className="grid gap-7 md:grid-cols-3">
          {vertical.map((article, index) => (
            <VerticalCard key={article.id} article={article} index={index} />
          ))}
        </section>
      )}

      <section className="grid gap-8 bg-[#F8F6F1] px-5 py-8 md:grid-cols-[1fr_320px] md:px-8">
        <div>
          <SectionHeader kicker="Classement" title="Les plus lus" />
          <div className="mt-4">
            {textRanked.map((article, index) => (
              <TextOnlyCard key={article.id} article={article} rank={index + 1} />
            ))}
          </div>
        </div>
        <StatCard articles={articles} />
      </section>

      <section className="grid gap-8 md:grid-cols-2">
        <AnalysisCard article={analysis} />
        <QuoteCard article={quote} />
      </section>

      {more.length > 0 && (
        <section className="space-y-6">
          <SectionHeader kicker="A suivre" title="Derniers angles" />
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((article, index) => (
              <VerticalCard key={article.id} article={article} index={index} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function NewsGridSkeleton() {
  return (
    <div className="space-y-8" aria-label="Chargement">
      <div className="h-[360px] animate-pulse bg-[#EDEBE6]" />
      <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <NewsCardSkeleton key={i} />)}
      </div>
    </div>
  );
}
