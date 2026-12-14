import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, TrendingUp } from "lucide-react";
import type { Article } from "@/lib/types";
import { routes } from "@/lib/routes";

export function HomepageSidebar({ latest, trending, ad, stickyAd }: { latest: Article[]; trending: Article[]; ad?: ReactNode; stickyAd?: ReactNode }) {
  return (
    <aside className="homepage-sidebar" aria-label="En complément de l’actualité">
      <section className="homepage-widget">
        <div className="homepage-widget__heading"><TrendingUp aria-hidden="true" /><h2>Les plus lus</h2></div>
        <div className="homepage-trend-list">{trending.slice(0, 5).map((article, index) => <Link key={article.id} href={routes.article(article.slug)}><span className="homepage-trend-list__rank">{String(index + 1).padStart(2, "0")}</span><span><strong>{article.title}</strong><small>{formatDate(article.publishedAt)}</small></span><ArrowUpRight aria-hidden="true" /></Link>)}</div>
      </section>

      {ad}

      <section className="homepage-widget homepage-widget--latest">
        <div className="homepage-widget__heading"><h2>À lire maintenant</h2></div>
        <div className="homepage-widget__links">{latest.slice(0, 4).map((article) => <Link key={article.id} href={routes.article(article.slug)}><span><strong>{article.title}</strong><small>{formatDate(article.publishedAt)}</small></span><ArrowUpRight aria-hidden="true" /></Link>)}</div>
      </section>

      {stickyAd ? <div className="sidebar-sticky-ad">{stickyAd}</div> : null}
    </aside>
  );
}

function formatDate(value?: string) {
  if (!value) return "Aujourd’hui";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(date) : "Aujourd’hui";
}
