import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCategoryLabel } from "@/config/categories";
import type { Article, CategorySlug } from "@/lib/types";
import { HomepageStoryCard } from "./homepage-story-card";

export function CategoryBlock({ category, articles }: { category: CategorySlug; articles: Article[] }) {
  if (!articles.length) return null;
  const [lead, ...rest] = articles.slice(0, 4);
  return <section className="home-category" aria-labelledby={`category-${category}`}><div className="home-section__heading"><div><p className="home-kicker">Rubrique</p><h2 id={`category-${category}`} className="home-section__title">{getCategoryLabel(category)}</h2></div><Link href={`/categories/${category}`} className="home-section__link">Voir la rubrique <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link></div><div className="home-category__grid"><HomepageStoryCard article={lead} variant="feature" /><div className="home-category__list">{rest.map((article) => <HomepageStoryCard key={article.id} article={article} variant="compact" showExcerpt={false} />)}</div></div></section>;
}
