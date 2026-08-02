import { Clock3 } from "lucide-react";
import type { Article } from "@/lib/types";
import { extractArticleTimeline } from "@/lib/article-insights";

export function ArticleTimeline({ article }: { article: Article }) {
  const items = extractArticleTimeline(article);
  if (items.length < 2) return null;
  return <section className="article-timeline" aria-labelledby="article-timeline-title"><div className="article-section-heading"><p className="article-section-kicker">Chronologie</p><h2 id="article-timeline-title">Le deroulement des faits</h2></div><ol>{items.map((item) => <li key={`${item.time}-${item.event}`}><div className="article-timeline__time"><Clock3 aria-hidden="true" />{item.time}</div><p>{item.event}</p></li>)}</ol></section>;
}
