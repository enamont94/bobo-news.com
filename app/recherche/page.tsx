import Link from "next/link";
import { Search } from "@/components/icons";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { articles } from "@/lib/content";

type Props = {
  searchParams: Promise<{ q?: string }>;
};

export default async function SearchPage({ searchParams }: Props) {
  const { q = "" } = await searchParams;
  const query = q.toLowerCase();
  const results = query
    ? articles.filter((article) =>
        [article.title, article.excerpt, article.category, ...article.tags].join(" ").toLowerCase().includes(query),
      )
    : articles;

  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="container page-hero">
        <h1>Recherche</h1>
        <p className="lead">Retrouvez les articles par sujet, catégorie ou balise éditoriale.</p>
        <form className="newsletter-form" action="/recherche">
          <input className="input" type="search" name="q" defaultValue={q} placeholder="IA, économie, sport..." />
          <button className="primary-button" type="submit">
            <Search size={17} />
            Rechercher
          </button>
        </form>
        <section className="section">
          <div className="grid article-grid">
            {results.map((article) => (
              <Link className="article-card" href={`/articles/${article.slug}`} key={article.slug}>
                <div className="article-body">
                  <span className="tag">{article.category}</span>
                  <h3>{article.title}</h3>
                  <p>{article.excerpt}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
