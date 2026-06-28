import type { Metadata } from "next";
import { PremiumHomepage } from "@/components/PremiumHomepage";
import { getGoogleNewsDigest } from "@/lib/googleNews";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Bobo News - L'actualite essentielle",
    description:
      "Media numerique francais premium. International, business, tech, politique, science, culture et marches - source, verifie, lisible.",
    alternates: { canonical: "/" },
    openGraph: {
      title: "Bobo News - L'actualite essentielle",
      description: "L'actualite essentielle, sourcee et verifiee.",
      type: "website",
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title: "Bobo News",
      description: "L'actualite essentielle, sourcee et verifiee.",
    },
  };
}

export default async function HomePage() {
  const digest = await getGoogleNewsDigest();
  const hero = digest.hero;

  const jsonLd = hero
    ? {
        "@context": "https://schema.org",
        "@type": "NewsArticle",
        headline: hero.title,
        description: hero.description,
        image: hero.image,
        datePublished: hero.publishedAt,
        dateModified: digest.generatedAt,
        author: { "@type": "Organization", name: hero.author ?? hero.source },
        publisher: { "@type": "Organization", name: "Bobo News", logo: { "@type": "ImageObject", url: "/favicon.ico" } },
        mainEntityOfPage: hero.link,
      }
    : { "@context": "https://schema.org", "@type": "WebSite", name: "Bobo News", url: "/" };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PremiumHomepage digest={digest} />
    </>
  );
}
