"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Clock } from "lucide-react";
import { useState } from "react";
import { NewsCardSkeleton } from "@/components/NewsCard";
import type { Article } from "@/types/article";

const CATEGORY_COLORS: Record<string, string> = {
  France:        "#2563EB",
  International: "#64748B",
  Tech:          "#7C3AED",
  Sport:         "#059669",
  Politique:     "#DC2626",
  Science:       "#0891B2",
  Culture:       "#BE185D",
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

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(iso));
}

/* ── Featured card: full-width, image left 60%, text right ── */
function FeaturedCard({ article }: { article: Article }) {
  const color = CATEGORY_COLORS[article.category] ?? "#2563EB";
  const gradient = CATEGORY_GRADIENTS[article.category] ?? CATEGORY_GRADIENTS.France;
  const [imgError, setImgError] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, ease: "easeOut" }}
    >
      <Link
        href={`/articles/${article.slug}`}
        className="group grid overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white transition-shadow hover:shadow-[0_12px_32px_rgba(15,23,42,.1)] md:grid-cols-[3fr_2fr]"
      >
        {/* Image */}
        <div className="relative aspect-[16/9] overflow-hidden md:aspect-auto" style={{ background: imgError ? gradient : "#F1F5F9" }}>
          {!imgError && (
            <img
              src={article.image}
              alt=""
              loading="eager"
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              onError={() => setImgError(true)}
            />
          )}
          {imgError && <div className="flex h-full min-h-[200px] items-center justify-center"><span className="text-[11px] font-[800] uppercase tracking-[0.2em] text-white/50">{article.category}</span></div>}
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent md:hidden" />
          <div
            className="absolute bottom-0 left-0 right-0 h-[3px]"
            style={{ background: color }}
          />
        </div>

        {/* Text */}
        <div className="flex flex-col justify-center p-6 md:p-8">
          <span
            className="mb-3 inline-block text-[11px] font-[800] uppercase tracking-[0.2em]"
            style={{ color }}
          >
            {article.category}
          </span>
          <h2 className="font-serif text-[clamp(22px,2.8vw,34px)] font-[400] leading-[1.1] text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
            {article.title}
          </h2>
          <p className="mt-3 line-clamp-3 text-[15px] leading-[1.65] text-[#475569]">
            {article.description}
          </p>
          <div className="mt-5 flex items-center gap-2 text-[12px] font-[600] text-[#94A3B8]">
            <Clock size={11} />
            {relativeTime(article.publishedAt)}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

/* ── Standard card: compact, 16:9 image, 2-line title ── */
function StandardCard({ article, index = 0 }: { article: Article; index?: number }) {
  const color = CATEGORY_COLORS[article.category] ?? "#2563EB";
  const gradient = CATEGORY_GRADIENTS[article.category] ?? CATEGORY_GRADIENTS.France;
  const [imgError, setImgError] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.4, delay: index * 0.06, ease: "easeOut" }}
    >
      <Link
        href={`/articles/${article.slug}`}
        className="group block overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white transition-shadow hover:shadow-[0_8px_24px_rgba(15,23,42,.08)]"
      >
        <div className="relative aspect-[16/9] overflow-hidden" style={{ background: imgError ? gradient : "#F1F5F9" }}>
          {!imgError && (
            <img
              src={article.image}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-600 group-hover:scale-[1.03]"
              onError={() => setImgError(true)}
            />
          )}
          {imgError && <div className="flex h-full items-center justify-center"><span className="text-[10px] font-[800] uppercase tracking-[0.2em] text-white/50">{article.category}</span></div>}
          <div className="absolute bottom-0 left-0 right-0 h-[2px]" style={{ background: color }} />
        </div>
        <div className="p-5">
          <span className="mb-2 block text-[10px] font-[800] uppercase tracking-[0.2em]" style={{ color }}>
            {article.category}
          </span>
          <h3 className="line-clamp-2 text-[17px] font-[700] leading-[1.3] text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
            {article.title}
          </h3>
          <div className="mt-3 flex items-center gap-2 text-[11px] font-[600] text-[#94A3B8]">
            <Clock size={10} />
            {relativeTime(article.publishedAt)}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

/* ── Horizontal card: image left, text right ── */
function HorizontalCard({ article, index = 0 }: { article: Article; index?: number }) {
  const color = CATEGORY_COLORS[article.category] ?? "#2563EB";
  const gradient = CATEGORY_GRADIENTS[article.category] ?? CATEGORY_GRADIENTS.France;
  const [imgError, setImgError] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.38, delay: index * 0.05, ease: "easeOut" }}
    >
      <Link
        href={`/articles/${article.slug}`}
        className="group flex gap-4 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white p-4 transition-shadow hover:shadow-[0_6px_20px_rgba(15,23,42,.07)]"
      >
        <div className="relative h-[80px] w-[110px] shrink-0 overflow-hidden rounded-lg" style={{ background: imgError ? gradient : "#F1F5F9" }}>
          {!imgError && (
            <img
              src={article.image}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              onError={() => setImgError(true)}
            />
          )}
        </div>
        <div className="min-w-0 flex flex-col justify-center">
          <span className="mb-1.5 block text-[10px] font-[800] uppercase tracking-[0.18em]" style={{ color }}>
            {article.category}
          </span>
          <p className="line-clamp-2 text-[14px] font-[700] leading-[1.35] text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
            {article.title}
          </p>
          <span className="mt-2 text-[11px] font-[500] text-[#94A3B8]">
            {relativeTime(article.publishedAt)}
          </span>
        </div>
      </Link>
    </motion.div>
  );
}

/* ── Text-only card (no image) — for variety ── */
function TextCard({ article, rank }: { article: Article; rank: number }) {
  const color = CATEGORY_COLORS[article.category] ?? "#2563EB";
  return (
    <Link
      href={`/articles/${article.slug}`}
      className="group flex items-start gap-4 border-t border-[#E5E7EB] py-4 first:border-0 first:pt-0"
    >
      <span className="mt-1 shrink-0 text-[22px] font-[800] leading-none text-[#E5E7EB]">
        {String(rank).padStart(2, "0")}
      </span>
      <div>
        <span className="mb-1 block text-[10px] font-[800] uppercase tracking-[0.18em]" style={{ color }}>
          {article.category}
        </span>
        <p className="line-clamp-2 text-[14px] font-[700] leading-[1.35] text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
          {article.title}
        </p>
        <span className="mt-1 block text-[11px] text-[#94A3B8]">{relativeTime(article.publishedAt)}</span>
      </div>
    </Link>
  );
}

/* ── Section header — Apple News style ── */
function SectionHeader({ kicker, title, href }: { kicker: string; title: string; href?: string }) {
  return (
    <div className="flex items-end justify-between border-b-2 border-[#0F172A] pb-3">
      <div>
        <p className="text-[10px] font-[800] uppercase tracking-[0.28em] text-[#2563EB]">{kicker}</p>
        <h2 className="mt-0.5 text-[22px] font-[800] tracking-[-0.01em] text-[#0F172A]">{title}</h2>
      </div>
      {href && (
        <a href={href} className="text-[12px] font-[700] text-[#2563EB] transition hover:text-[#1D4ED8]">
          Voir tout →
        </a>
      )}
    </div>
  );
}

/* ── Main varied grid ──────────────────────────────────────── */
export function NewsGrid({ articles }: { articles: Article[] }) {
  if (articles.length === 0) {
    return (
      <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-12 text-center">
        <p className="text-[14px] text-[#94A3B8]">Aucun article disponible pour le moment.</p>
      </section>
    );
  }

  const [featured, ...rest] = articles;
  const row1 = rest.slice(0, 3);       // 3 standard cards
  const row2 = rest.slice(3, 6);       // 3 horizontal cards
  const row3 = rest.slice(6, 9);       // 3 more standard cards
  const ranked = rest.slice(9, 14);    // ranked text list

  return (
    <div className="space-y-10">

      {/* ── Block 1: Featured + section header ── */}
      <section className="space-y-5">
        <SectionHeader kicker="À la une" title="Les sujets qui dominent" />
        <FeaturedCard article={featured} />
      </section>

      {/* ── Block 2: 3 standard cards ── */}
      {row1.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {row1.map((a, i) => (
            <StandardCard key={a.id} article={a} index={i} />
          ))}
        </div>
      )}

      {/* ── Block 3: Horizontal compact list ── */}
      {row2.length > 0 && (
        <section className="space-y-5">
          <SectionHeader kicker="Tendances" title="En ce moment" />
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {row2.map((a, i) => (
              <HorizontalCard key={a.id} article={a} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* ── Block 4: 3 more standard cards ── */}
      {row3.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {row3.map((a, i) => (
            <StandardCard key={a.id} article={a} index={i} />
          ))}
        </div>
      )}

      {/* ── Block 5: Ranked text list ── */}
      {ranked.length > 0 && (
        <section className="space-y-5">
          <SectionHeader kicker="Les plus lus" title="Classement" />
          <div className="rounded-2xl border border-[#E5E7EB] bg-white px-6 py-2">
            {ranked.map((a, i) => (
              <TextCard key={a.id} article={a} rank={i + 1} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function NewsGridSkeleton() {
  return (
    <div className="space-y-5" aria-label="Chargement">
      <div className="h-[280px] animate-pulse rounded-2xl bg-[#F1F5F9]" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <NewsCardSkeleton key={i} />)}
      </div>
    </div>
  );
}
