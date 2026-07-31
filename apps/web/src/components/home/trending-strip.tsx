import Link from "next/link";
import { Flame, Eye } from "lucide-react";
import { CategoryBadge } from "@/components/article/category-badge";
import { ArticleImage } from "@/components/media/article-image";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";

export function TrendingStrip({ articles }: { articles: Article[] }) {
  return <section className="home-section" aria-labelledby="trending-title"><div className="home-section__heading"><div><p className="home-kicker"><Flame className="h-4 w-4" aria-hidden="true" />Ce qui retient l’attention</p><h2 id="trending-title" className="home-section__title">Les plus lus aujourd’hui</h2></div><Link href="/actualites?sort=popular" className="home-section__link">Tout voir <span aria-hidden="true">→</span></Link></div><div className="trending-strip">{articles.slice(0, 6).map((article, index) => <article key={article.id} className="trending-card"><div className="trending-card__image"><ArticleImage src={article.imageUrl} alt={article.imageAlt ?? article.title} category={article.category} imageKind={article.imageKind} ratio="related" id={article.id} slug={article.slug} title={article.title} tags={article.tags} /></div><div className="trending-card__body"><span className="trending-card__rank">0{index + 1}</span><CategoryBadge category={article.category} /><Link href={routes.article(article.slug)}><h3>{article.title}</h3></Link><p><Eye className="h-3.5 w-3.5" aria-hidden="true" />{Math.max(1, (article.score ?? 0) * 12)} lectures · {article.readingTime} min</p></div></article>)}</div></section>;
}
