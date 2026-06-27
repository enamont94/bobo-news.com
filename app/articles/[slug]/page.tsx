import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BottomNavigation, EditorialFooter, MediaNavbar, Newsletter } from "@/components/news-home";
import { articles, getArticle } from "@/lib/content";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticle(slug);

  if (!article) {
    return { title: "Article introuvable" };
  }

  return {
    title: article.title,
    description: article.excerpt,
    alternates: {
      canonical: `/articles/${article.slug}`,
    },
    openGraph: {
      title: article.title,
      description: article.excerpt,
      images: [article.image],
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.excerpt,
      images: [article.image],
    },
  };
}

export function generateStaticParams() {
  return articles.map((article) => ({ slug: article.slug }));
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = getArticle(slug);

  if (!article) {
    notFound();
  }

  const related = articles.filter((item) => item.slug !== article.slug).slice(0, 3);

  const schema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.excerpt,
    image: article.image,
    author: { "@type": "Person", name: article.author },
    datePublished: article.date,
    publisher: { "@type": "Organization", name: "Bobo News" },
    dateModified: article.date,
    isAccessibleForFree: true,
  };
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: article.faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: "/" },
      { "@type": "ListItem", position: 2, name: article.category, item: `/categories/${article.category.toLowerCase()}` },
      { "@type": "ListItem", position: 3, name: article.title, item: `/articles/${article.slug}` },
    ],
  };

  return (
    <div className="media-page">
      <MediaNavbar />
      <main className="ed-article-page" id="main-content">
        <div className="ed-reading-progress" aria-hidden="true" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
        <nav className="ed-shell ed-breadcrumb" aria-label="Fil d'Ariane">
          <Link href="/">Accueil</Link>
          <span>/</span>
          <Link href={`/categories/${article.category.toLowerCase()}`}>{article.category}</Link>
        </nav>
        <div className="ed-shell ed-article-layout">
          <article className="ed-article-shell">
            <div className="ed-meta">
              <Link href={`/categories/${article.category.toLowerCase()}`}>
                {article.category}
              </Link>
              <span>{article.author}</span>
              <span>{article.date}</span>
              <span>{article.readTime}</span>
            </div>
            <h1>{article.title}</h1>
            <p className="ed-article-lead">{article.excerpt}</p>
            <div className="ed-article-trust">
              <span>Sources: Google News, RSS, communiqués partenaires</span>
              <span>Fact checking: réalisé</span>
              <span>Niveau de confiance: élevé</span>
              <span>IA supervisée par la rédaction</span>
            </div>
            <Image className="ed-article-image" src={article.image} alt="" width={1400} height={900} priority sizes="(max-width: 980px) 100vw, 850px" />
            <div className="ed-article-content">
              {article.sections.map((section) => (
                <section id={section.title.toLowerCase().replaceAll(" ", "-")} key={section.title}>
                  <h2>{section.title}</h2>
                  {section.body.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </section>
              ))}
              <h2>Conclusion</h2>
              <p>
                Le modèle BoboNews montre comment un média peut industrialiser la production sans perdre le pilotage
                éditorial. La valeur se concentre dans les sources, les règles de validation et la distribution.
              </p>
              <h2>FAQ</h2>
              {article.faq.map((item) => (
                <section key={item.question}>
                  <h3>{item.question}</h3>
                  <p>{item.answer}</p>
                </section>
              ))}
              <h2>Sources</h2>
              <p>Google News, flux RSS configurés, communiqués partenaires et veille éditoriale interne.</p>
            </div>
          </article>
          <aside className="ed-toc">
            <strong>Sommaire</strong>
            {article.sections.map((section) => (
              <a href={`#${section.title.toLowerCase().replaceAll(" ", "-")}`} key={section.title}>
                {section.title}
              </a>
            ))}
            <strong>Confiance</strong>
            <p>Article enrichi par IA, relu selon les règles éditoriales Bobo News.</p>
          </aside>
        </div>

        <section className="ed-shell ed-related">
          <div className="ed-section-head">
            <span>Articles liés</span>
            <h2>Continuer la lecture</h2>
          </div>
          <div className="ed-related-grid">
            {related.map((item) => (
              <Link className="ed-related-card" href={`/articles/${item.slug}`} key={item.slug}>
                <Image src={item.image} alt="" width={720} height={480} sizes="(max-width: 980px) 100vw, 33vw" />
                <div>
                  <span>{item.category}</span>
                  <h3>{item.title}</h3>
                  <p>{item.excerpt}</p>
                </div>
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
