import Link from "next/link";
import { ArrowUpRight, Mail, Tag, TrendingUp } from "lucide-react";
import type { Article } from "@/lib/types";
import { getCategoryLabel } from "@/config/categories";
import { routes } from "@/lib/routes";

export function HomepageSidebar({ latest, trending }: { latest: Article[]; trending: Article[] }) {
  return (
    <aside className="homepage-sidebar" aria-label="En complément de l’actualité">
      <section className="homepage-widget homepage-widget--newsletter">
        <div className="homepage-widget__icon"><Mail aria-hidden="true" /></div>
        <p className="homepage-widget__eyebrow">La newsletter Bobo News</p>
        <h2>Les faits qui méritent votre temps.</h2>
        <p>Une sélection claire, trois fois par semaine, directement dans votre boîte mail.</p>
        <Link href="/#newsletter" className="homepage-widget__button">S’inscrire <ArrowUpRight aria-hidden="true" /></Link>
      </section>

      <section className="homepage-widget">
        <div className="homepage-widget__heading"><TrendingUp aria-hidden="true" /><h2>🔥 Tendances</h2></div>
        <div className="homepage-trend-list">{trending.slice(0, 5).map((article, index) => <Link key={article.id} href={routes.article(article.slug)}><span className="homepage-trend-list__rank">{String(index + 1).padStart(2, "0")}</span><span><strong>{article.title}</strong><small>{Math.max(1, (article.score ?? 0) * 12).toLocaleString("fr-FR")} lectures</small></span></Link>)}</div>
      </section>

      <section className="homepage-widget">
        <div className="homepage-widget__heading"><span aria-hidden="true">📈</span><h2>Les plus lus</h2></div>
        <div className="homepage-widget__links">{trending.slice(0, 3).map((article) => <Link key={article.id} href={routes.article(article.slug)}>{article.title}<ArrowUpRight aria-hidden="true" /></Link>)}</div>
      </section>

      <section className="homepage-widget">
        <div className="homepage-widget__heading"><span aria-hidden="true">📰</span><h2>Dernières actualités</h2></div>
        <div className="homepage-widget__links">{latest.slice(0, 4).map((article) => <Link key={article.id} href={routes.article(article.slug)}><span><strong>{article.title}</strong><small>{formatDate(article.publishedAt)}</small></span><ArrowUpRight aria-hidden="true" /></Link>)}</div>
      </section>

      <section className="homepage-widget">
        <div className="homepage-widget__heading"><Tag aria-hidden="true" /><h2>📂 Catégories</h2></div>
        <div className="homepage-category-links">{["france", "international", "politique", "tech", "science", "culture", "sport"].map((category) => <Link key={category} href={routes.category(category as Article["category"])}>{getCategoryLabel(category as Article["category"])}</Link>)}</div>
      </section>
    </aside>
  );
}

function formatDate(value?: string) {
  if (!value) return "Aujourd’hui";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(date) : "Aujourd’hui";
}
