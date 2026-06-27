import Link from "next/link";
import { BottomNavigation, EditorialFooter, MediaNavbar, Newsletter } from "@/components/news-home";
import { articles, categories } from "@/lib/content";

export default function CategoriesPage() {
  return (
    <div className="media-page">
      <MediaNavbar />
      <main id="main-content">
        <section className="ed-shell ed-category-hero">
          <div>
            <span>Catégories</span>
            <h1>Toutes les rubriques</h1>
            <p>Une architecture claire pour suivre l'actualité par territoire, secteur, format et niveau d'analyse.</p>
          </div>
          <aside>
            <strong>16 verticales</strong>
            <p>Chaque page combine hero, description, dernières infos, top articles et newsletter.</p>
          </aside>
        </section>
        <section className="ed-shell ed-category-feed">
          <div className="ed-category-index">
            {categories.map((category) => (
              <Link className="ed-category-index-card" href={`/categories/${category.toLowerCase()}`} key={category}>
                <span>{articles.filter((article) => article.category === category || article.tags.includes(category)).length || 1} articles</span>
                <strong>{category}</strong>
                <p>Dernières infos, top articles, sources et analyses rapides.</p>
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
