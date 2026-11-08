import { diverseRecentArticles } from "@/lib/editorial-feed";
import Link from "next/link";
import { ArrowRight, Radio } from "lucide-react";
import { ArticleImage } from "@/components/media/article-image";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";
import { currentTimestamp } from "@/lib/date-utils";

/**
 * Bandeau « Les dernières 24 heures » de l'accueil : les publications du jour
 * en premier, avec l'heure relative. À défaut, les dernières publications.
 */
export function Last24hStrip({ recent, fallback }: { recent: Article[]; fallback: Article[] }) {
  const hasRecent = recent.length > 0;
  const items = diverseRecentArticles(hasRecent ? recent : fallback);
  if (!items.length) return null;
  const now = currentTimestamp();

  return (
    <section className="last24" aria-labelledby="last24-title">
      <div className="last24__head">
        <h2 id="last24-title">
          <span className="last24__live" aria-hidden="true">
            <Radio className="h-4 w-4" />
          </span>
          {hasRecent ? "Les dernières 24 heures" : "Dernières publications"}
          {hasRecent ? <span className="last24__count">{recent.length}</span> : null}
        </h2>
        <Link href={routes.actualites}>
          Tout le fil <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
      <ol className="last24__track">
        {items.map((article, index) => (
          <li key={article.id}>
            <Link href={routes.article(article.slug)} className="last24__card">
              <ArticleImage
                src={article.imageUrl}
                alt={article.imageAlt ?? article.title}
                category={article.category}
                imageKind={article.imageKind}
                imageCredit={article.imageCredit}
                imageSource={article.imageSource}
                ratio="featured"
                priority={index < 2}
                id={article.id}
                slug={article.slug}
                title={article.title}
                tags={article.tags}
              />
              <time dateTime={article.publishedAt}>{formatRelative(article.publishedAt, now)}</time>
              <span className="last24__title">{article.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function formatRelative(value: string | undefined, now: number) {
  const timestamp = new Date(value ?? 0).getTime();
  if (!Number.isFinite(timestamp) || !timestamp) return "";
  const minutes = Math.max(0, Math.round((now - timestamp) / 60_000));
  if (minutes < 60) return `Il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Il y a ${hours} h`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(new Date(timestamp));
}

