import { diverseRecentArticles } from "@/lib/editorial-feed";
import { buildPageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { Radio } from "lucide-react";
import { HomepageArticleRow } from "@/components/home/homepage-article-row";
import { Container } from "@/components/ui/container";
import { OFFICIAL_CATEGORIES } from "@/config/categories";
import { getPublishedArticles } from "@/services/articles.service";
import type { Article } from "@/lib/types";
import { currentTimestamp } from "@/lib/date-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({ title: "Actualités des dernières 24 heures", description: "Toute l’actualité publiée par Bobo News : les dernières 24 heures en premier, puis les articles précédents, par rubrique.", path: "/actualites", kicker: "En direct" });

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Fil d'actualité de Bobo News (articles de la rédaction uniquement, avec leurs
 * images) : les dernières 24 heures sont mises en avant, puis l'historique.
 */
export default async function ActualitesPage({ searchParams }: { searchParams: Promise<{ rubrique?: string }> }) {
  const { rubrique } = await searchParams;
  const activeCategory = OFFICIAL_CATEGORIES.find((category) => category.slug === rubrique)?.slug;
  const now = currentTimestamp();

  const all = (await getPublishedArticles())
    .filter((article) => !activeCategory || article.category === activeCategory)
    .sort((a, b) => time(b) - time(a));
  const last24h = all.filter((article) => now - time(article) <= DAY_MS);
  const older = all.filter((article) => now - time(article) > DAY_MS).slice(0, 24);
  const lastUpdate = all[0] ? time(all[0]) : 0;

  return (
    <Container className="actualites-page py-[var(--space-page-y)]">
      <header className="actualites-page__header">
        <h1>Actualités</h1>
        <p>Toute l’actualité de la rédaction, mise à jour en continu.{lastUpdate ? ` Dernière publication ${formatRelative(lastUpdate, now)}.` : ""}</p>
        <nav className="actualites-page__filters" aria-label="Filtrer par rubrique">
          <Link href="/actualites" aria-current={!activeCategory ? "page" : undefined}>
            Tout
          </Link>
          {OFFICIAL_CATEGORIES.map((category) => (
            <Link key={category.slug} href={`/actualites?rubrique=${category.slug}`} aria-current={activeCategory === category.slug ? "page" : undefined}>
              {category.label}
            </Link>
          ))}
        </nav>
      </header>

      <section className="actualites-page__section actualites-page__section--live" aria-labelledby="last-24h-title">
        <div className="actualites-page__section-head">
          <h2 id="last-24h-title">
            <span className="actualites-page__live" aria-hidden="true">
              <Radio className="h-4 w-4" />
            </span>
            Les dernières 24 heures
          </h2>
          <span className="actualites-page__count">{last24h.length} article{last24h.length > 1 ? "s" : ""}</span>
        </div>
        {last24h.length ? (
          <>
            {!activeCategory ? <p className="mb-4 text-sm text-neutral-600">Rubriques alternées, articles du plus récent au plus ancien dans chaque rubrique.</p> : null}
            <ArticleList articles={activeCategory ? last24h : diverseRecentArticles(last24h, last24h.length, now)} withTime now={now} />
          </>
        ) : (
          <p className="actualites-page__empty">Aucun nouvel article depuis 24 heures. Les prochaines publications apparaîtront ici en premier.</p>
        )}
      </section>

      {older.length ? (
        <section className="actualites-page__section" aria-labelledby="older-title">
          <div className="actualites-page__section-head">
            <h2 id="older-title">Précédemment</h2>
          </div>
          <ArticleList articles={older} now={now} />
        </section>
      ) : null}
    </Container>
  );
}

function ArticleList({ articles, withTime = false, now }: { articles: Article[]; withTime?: boolean; now: number }) {
  return (
    <ol className="actualites-page__list">
      {articles.map((article, index) => (
        <li key={article.id}>
          {withTime ? <time dateTime={article.publishedAt}>{formatRelative(time(article), now)}</time> : null}
          <HomepageArticleRow article={article} priority={index < 2} variant={index === 0 && withTime ? "default" : "compact"} />
        </li>
      ))}
    </ol>
  );
}

function time(article: Article) {
  const value = new Date(article.publishedAt ?? 0).getTime();
  return Number.isFinite(value) ? value : 0;
}

function formatRelative(timestamp: number, now: number) {
  const minutes = Math.max(0, Math.round((now - timestamp) / 60_000));
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `le ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(new Date(timestamp))}`;
}

