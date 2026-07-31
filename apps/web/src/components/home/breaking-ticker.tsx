import Link from "next/link";
import { ArrowUpRight, Radio } from "lucide-react";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";

export function BreakingTicker({ articles }: { articles: Article[] }) {
  const items = articles.slice(0, 5);
  if (!items.length) return null;
  return <section className="breaking-ticker" aria-label="Dernières nouvelles"><div className="breaking-ticker__label"><Radio className="h-4 w-4" aria-hidden="true" />En direct</div><div className="breaking-ticker__track">{items.concat(items).map((article, index) => <Link key={`${article.id}-${index}`} href={routes.article(article.slug)} className="breaking-ticker__item"><span>{article.title}</span><ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>)}</div></section>;
}
