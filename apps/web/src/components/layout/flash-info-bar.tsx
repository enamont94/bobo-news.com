import Link from "next/link";
import { routes } from "@/lib/routes";
import { getLatestArticles } from "@/services/articles.service";

/**
 * Bandeau « Flash info » du jour, affiché en haut de toutes les pages publiques :
 * les titres publiés aujourd'hui (à défaut, les plus récents) défilent à côté
 * de la signature « Bobo News — vos informations 7/7 · 24/24 ».
 */
export async function FlashInfoBar() {
  let headlines: Array<{ id: string; slug: string; title: string }> = [];
  try {
    const latest = await getLatestArticles(12);
    const today = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
    const todays = latest.filter((article) => article.publishedAt && new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date(article.publishedAt)) === today);
    headlines = (todays.length >= 3 ? todays : latest).slice(0, 8);
  } catch {
    headlines = [];
  }

  return (
    <div className="flash-info" role="region" aria-label="Flash info du jour">
      <span className="flash-info__label">
        <span className="flash-info__dot" aria-hidden="true" />
        Flash info
      </span>
      <div className="flash-info__viewport">
        {headlines.length ? (
          <div className="flash-info__track">
            {[...headlines, ...headlines].map((article, index) => (
              <Link key={`${article.id}-${index}`} href={routes.article(article.slug)} className="flash-info__item" tabIndex={index >= headlines.length ? -1 : undefined} aria-hidden={index >= headlines.length || undefined}>
                {article.title}
              </Link>
            ))}
          </div>
        ) : (
          <p className="flash-info__item">L’actualité du jour arrive dans quelques instants.</p>
        )}
      </div>
      <p className="flash-info__brand">
        <strong>BOBO NEWS</strong>
        <span>Vos informations 7/7 · 24/24</span>
      </p>
    </div>
  );
}
