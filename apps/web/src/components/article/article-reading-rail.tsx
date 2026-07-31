"use client";

import { Bookmark, Check, Clock3, Mail, Share2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ShareArticleButton } from "./share-article-button";
import type { Article } from "@/lib/types";

type Props = { title: string; slug: string; excerpt: string; readingTime: number; sections: string[]; latestArticles: Article[]; trendingArticles: Article[] };

export function ArticleReadingRail({ title, slug, excerpt, readingTime, sections, latestArticles, trendingArticles }: Props) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const update = () => {
      const article = document.querySelector(".article-column");
      if (!article) return;
      const bounds = article.getBoundingClientRect();
      const total = Math.max(article.scrollHeight - window.innerHeight, 1);
      setProgress(Math.min(1, Math.max(0, (window.innerHeight * 0.35 - bounds.top) / total)));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  async function copyLink() {
    try { await navigator.clipboard.writeText(`https://bobo-news.com/articles/${slug}`); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { /* Share remains available. */ }
  }
  return (
    <aside className="article-rail" aria-label="Outils de lecture">
      <div className="article-rail__block">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500"><Clock3 className="h-4 w-4" aria-hidden="true" />Lecture · {readingTime} min</div>
        <div className="article-rail__progress" aria-hidden="true"><span style={{ width: `${progress * 100}%` }} /></div>
      </div>
      <div className="article-rail__block">
        <p className="article-rail__label">À retenir dans cet article</p>
        {sections.length ? <nav aria-label="Sommaire"><ol className="space-y-2 text-sm leading-5 text-neutral-600">{sections.map((section, index) => <li key={section}><a className="inline-flex gap-2 hover:text-neutral-950" href={`#${sectionId(section)}`}><span className="text-neutral-400">0{index + 1}</span>{section}</a></li>)}</ol></nav> : <p className="text-sm text-neutral-500">Lecture libre</p>}
      </div>
      {latestArticles.length ? <RailList title="Dernières nouvelles" articles={latestArticles} /> : null}
      {trendingArticles.length ? <RailList title="Les plus lus" articles={trendingArticles} /> : null}
      <div className="article-rail__block flex flex-wrap gap-2">
        <ShareArticleButton title={title} slug={slug} excerpt={excerpt} />
        <button type="button" className={`touch-target inline-flex items-center gap-2 border px-3 py-2 text-sm font-semibold transition-colors ${saved ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-300 bg-white text-neutral-800 hover:border-neutral-950"}`} onClick={() => setSaved((value) => !value)} aria-pressed={saved}><Bookmark className="h-4 w-4" fill={saved ? "currentColor" : "none"} aria-hidden="true" />{saved ? "Enregistré" : "Garder"}</button>
        <button type="button" className="touch-target inline-flex items-center gap-2 border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold text-neutral-800 hover:border-neutral-950" onClick={copyLink}>{copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}{copied ? "Copié" : "Copier"}</button>
      </div>
      <div className="article-rail__newsletter"><Mail className="h-5 w-5" aria-hidden="true" /><p className="mt-3 font-semibold text-neutral-950">Le point du jour, sans bruit.</p><p className="mt-1 text-sm leading-6 text-neutral-600">Les sujets essentiels, trois fois par semaine.</p><Link href="/#newsletter" className="mt-4 inline-flex text-sm font-semibold text-neutral-950 underline underline-offset-4">S’inscrire</Link></div>
    </aside>
  );
}

function sectionId(value: string) {
  if (value === "À retenir") return "section-a-retenir";
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function RailList({ title, articles }: { title: string; articles: Article[] }) {
  return <div className="article-rail__block"><p className="article-rail__label">{title}</p><div className="space-y-3">{articles.map((article) => <Link key={article.id} href={`/articles/${article.slug}`} className="block text-sm font-semibold leading-5 text-neutral-800 hover:text-neutral-500">{article.title}<span className="mt-1 block text-xs font-normal text-neutral-500">{article.readingTime} min de lecture</span></Link>)}</div></div>;
}
