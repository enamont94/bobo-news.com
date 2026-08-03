import { AlertTriangle, Clock3, Euro, Flame, GraduationCap, Info, MapPin, ParkingCircle, Thermometer, Users } from "lucide-react";
import type { Article } from "@/lib/types";
import { extractArticleInsights, type ArticleInsight } from "@/lib/article-insights";

const icons = { clock: Clock3, map: MapPin, fire: Flame, people: Users, alert: AlertTriangle, money: Euro, road: ParkingCircle, school: GraduationCap, thermometer: Thermometer, info: Info } as const;

export function ArticleKeyFacts({ article }: { article: Article }) {
  const facts = extractArticleInsights(article);
  if (!facts.length) return null;
  return <section className="article-key-facts" aria-labelledby="article-key-facts-title"><div className="article-section-heading"><p className="article-section-kicker">L&apos;essentiel</p><h2 id="article-key-facts-title">A retenir tout de suite</h2></div><div className="article-key-facts__grid">{facts.map((fact) => <FactCard key={`${fact.label}-${fact.value}`} fact={fact} />)}</div></section>;
}

function FactCard({ fact }: { fact: ArticleInsight }) { const Icon = icons[fact.icon]; return <div className="article-fact-card"><Icon aria-hidden="true" /><div><p>{fact.label}</p><strong>{fact.value}</strong></div></div>; }
