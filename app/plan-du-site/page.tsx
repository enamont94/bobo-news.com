import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { articles, categories } from "@/lib/content";

export default function SitemapPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="container simple-page">
        <h1>Plan du site</h1>
        <ul>
          {["/", "/categories", "/recherche", "/contact", "/a-propos", "/dashboard"].map((href) => (
            <li key={href}>
              <Link href={href}>{href}</Link>
            </li>
          ))}
          {categories.map((category) => (
            <li key={category}>
              <Link href={`/categories/${category.toLowerCase()}`}>Categorie {category}</Link>
            </li>
          ))}
          {articles.map((article) => (
            <li key={article.slug}>
              <Link href={`/articles/${article.slug}`}>{article.title}</Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </div>
  );
}
