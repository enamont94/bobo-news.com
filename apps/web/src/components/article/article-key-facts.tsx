import { AlertTriangle, Clock3, Euro, Flame, GraduationCap, Info, MapPin, ParkingCircle, Thermometer, Users } from "lucide-react";
import type { Article } from "@/lib/types";
import { extractArticleInsights, type ArticleInsight } from "@/lib/article-insights";

const icons = { clock: Clock3, map: MapPin, fire: Flame, people: Users, alert: AlertTriangle, money: Euro, road: ParkingCircle, school: GraduationCap, thermometer: Thermometer, info: Info } as const;

export function ArticleKeyFacts({ article }: { article: Article }) {
  const facts = extractArticleInsights(article).slice(0, 3);
  if (!facts.length) return null;
  return <section className="article-key-facts" aria-labelledby="article-key-facts-title"><div className="article-section-heading"><h2 id="article-key-facts-title">À retenir tout de suite</h2></div><ul className="article-key-facts__grid">{facts.map((fact) => <FactCard key={`${fact.label}-${fact.value}`} fact={fact} />)}</ul></section>;
}

function FactCard({ fact }: { fact: ArticleInsight }) { const Icon = icons[fact.icon]; return <li className="article-fact-card"><Icon aria-hidden="true" /><div><p>{fact.label}</p><strong>{fact.value}</strong></div></li>; }
