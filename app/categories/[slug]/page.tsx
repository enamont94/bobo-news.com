import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BottomNavigation, EditorialFooter, MediaNavbar, Newsletter } from "@/components/news-home";
import { articles, categories, getCategoryArticles } from "@/lib/content";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `Categorie ${slug}`,
    description: `Articles BoboNews dans la categorie ${slug}.`,
    alternates: {
      canonical: `/categories/${slug}`,
    },
  };
}

export function generateStaticParams() {
  return categories.map((category) => ({ slug: category.toLowerCase() }));
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const category = categories.find((item) => item.toLowerCase() === slug) ?? slug;
  const categoryArticles = getCategoryArticles(category);
  const fallbackArticles = categoryArticles.length > 0 ? categoryArticles : articles.slice(0, 3);

  return (
    <div className="media-page">
      <MediaNavbar />
      <main id="main-content">
        <section className="ed-shell ed-category-hero">
          <div>
            <span>Categorie</span>
            <h1>{category}</h1>
            <p>
              Les dernieres infos, les articles de reference et les signaux editoriaux suivis par Bobo News pour cette rubrique.
            </p>
          </div>
          <aside>
            <strong>Methodologie</strong>
            <p>Sources classees, detection de doublons, controle humain et mise a jour continue.</p>
          </aside>
        </section>

        <section className="ed-shell ed-category-feed">
          <div className="ed-section-head">
            <span>Dernieres infos</span>
            <h2>Articles recents</h2>
          </div>
          <div className="ed-related-grid">
            {fallbackArticles.map((article, index) => (
              <Link className={index === 0 ? "ed-related-card is-large" : "ed-related-card"} href={`/articles/${article.slug}`} key={article.slug}>
                <Image src={article.image} alt="" width={860} height={560} sizes={index === 0 ? "(max-width: 980px) 100vw, 66vw" : "(max-width: 980px) 100vw, 33vw"} />
                <div>
                  <span>{article.category} · {article.readTime}</span>
                  <h3>{article.title}</h3>
                  <p>{article.excerpt}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
        <section className="ed-shell ed-category-feed">
          <div className="ed-section-head">
            <span>Top articles</span>
            <h2>Selection editoriale</h2>
          </div>
          <div className="ed-popular">
            {articles.slice(0, 6).map((article, index) => (
              <Link href={`/articles/${article.slug}`} key={`${article.slug}-top`}>
                <strong>{String(index + 1).padStart(2, "0")}</strong>
                <span>{article.category}</span>
                <h3>{article.title}</h3>
              </Link>
            ))}
          </div>
        </section>
        <Newsletter />
      </main>
      <EditorialFooter />
      <BottomNavigation />
    </div>
  );
}
