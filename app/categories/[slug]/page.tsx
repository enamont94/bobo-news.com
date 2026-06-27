import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BottomNavigation, EditorialFooter, MediaNavbar } from "@/components/news-home";
import { NewsCard } from "@/components/NewsCard";
import { getGoogleNewsDigest } from "@/lib/googleNews";
import type { NewsCategory } from "@/types/article";

export const revalidate = 300;

const ALL_CATEGORIES: NewsCategory[] = [
  "France", "International", "Tech", "Sport", "Politique", "Science", "Culture",
];

const CATEGORY_META: Record<NewsCategory, { color: string; gradient: string; description: string }> = {
  France:        { color: "#2563EB", gradient: "linear-gradient(135deg,#1e3a8a 0%,#2563eb 100%)", description: "Actualité nationale, politique intérieure et société française." },
  International: { color: "#0F172A", gradient: "linear-gradient(135deg,#0f172a 0%,#334155 100%)", description: "Diplomatie, conflits, économie mondiale et affaires étrangères." },
  Tech:          { color: "#7C3AED", gradient: "linear-gradient(135deg,#4c1d95 0%,#7c3aed 100%)", description: "Intelligence artificielle, startups, numérique et innovation." },
  Sport:         { color: "#059669", gradient: "linear-gradient(135deg,#064e3b 0%,#059669 100%)", description: "Football, tennis, athlétisme, natation et toutes les compétitions." },
  Politique:     { color: "#DC2626", gradient: "linear-gradient(135deg,#7f1d1d 0%,#dc2626 100%)", description: "Vie politique, élections, institutions et débats démocratiques." },
  Science:       { color: "#0891B2", gradient: "linear-gradient(135deg,#0c4a6e 0%,#0891b2 100%)", description: "Recherche, découvertes scientifiques, santé et environnement." },
  Culture:       { color: "#BE185D", gradient: "linear-gradient(135deg,#831843 0%,#be185d 100%)", description: "Cinéma, littérature, musique, art et patrimoine." },
};

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return ALL_CATEGORIES.map((c) => ({ slug: c.toLowerCase() }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = ALL_CATEGORIES.find((c) => c.toLowerCase() === slug);
  if (!category) return { title: "Catégorie introuvable" };
  const meta = CATEGORY_META[category];
  return {
    title: `${category} — Bobo News`,
    description: meta.description,
    alternates: { canonical: `/categories/${slug}` },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const category = ALL_CATEGORIES.find((c) => c.toLowerCase() === slug);

  if (!category) {
    return (
      <>
        <MediaNavbar />
        <main className="flex min-h-[60vh] items-center justify-center px-4">
          <div className="text-center">
            <h1 className="font-serif text-[40px] text-[#0F172A]">Catégorie introuvable</h1>
            <Link href="/categories" className="mt-4 inline-block text-[#2563EB] underline">
              Toutes les rubriques
            </Link>
          </div>
        </main>
        <EditorialFooter />
        <BottomNavigation />
      </>
    );
  }

  const meta = CATEGORY_META[category];
  const digest = await getGoogleNewsDigest();
  const categoryArticles = digest.articles.filter((a) => a.category === category);

  return (
    <>
      <MediaNavbar />
      <main id="main-content" className="min-h-screen bg-white">

        {/* Hero */}
        <div className="relative overflow-hidden" style={{ minHeight: 200, background: meta.gradient }}>
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/40" />
          <div className="relative mx-auto max-w-[1200px] px-4 pb-10 pt-14 md:px-8">
            <Link
              href="/categories"
              className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-[600] text-white/60 transition hover:text-white"
            >
              <ArrowLeft size={13} />
              Toutes les rubriques
            </Link>
            <p className="text-[11px] font-[800] uppercase tracking-[0.28em] text-white/60">Rubrique</p>
            <h1 className="mt-1 font-serif text-[clamp(36px,6vw,64px)] font-[400] leading-none text-white">
              {category}
            </h1>
            <p className="mt-3 max-w-lg text-[15px] text-white/70">{meta.description}</p>
            <p className="mt-4 text-[12px] font-[600] text-white/50">
              {categoryArticles.length} article{categoryArticles.length !== 1 ? "s" : ""} en ce moment
            </p>
          </div>
        </div>

        {/* Articles grid */}
        <div className="mx-auto max-w-[1200px] px-4 py-12 pb-28 md:px-8 lg:pb-12">
          {categoryArticles.length === 0 ? (
            <div className="flex min-h-[40vh] flex-col items-center justify-center text-center">
              <p className="text-[14px] text-[#94A3B8]">Aucun article disponible dans cette rubrique pour le moment.</p>
              <p className="mt-1 text-[12px] text-[#CBD5E1]">Revenez dans quelques minutes.</p>
              <Link href="/" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-5 py-2.5 text-[13px] font-[700] text-white hover:bg-[#2563EB] transition">
                Retour à l'accueil <ArrowRight size={13} />
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-8 flex items-end justify-between border-b-2 pb-4" style={{ borderColor: meta.color }}>
                <div>
                  <p className="text-[10px] font-[800] uppercase tracking-[0.28em]" style={{ color: meta.color }}>
                    {categoryArticles.length} articles
                  </p>
                  <h2 className="mt-0.5 text-[22px] font-[800] text-[#0F172A]">Dernières actualités</h2>
                </div>
                <Link href="/" className="hidden text-[12px] font-[700] text-[#94A3B8] hover:text-[#0F172A] transition sm:block">
                  Accueil →
                </Link>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {categoryArticles.map((article) => (
                  <NewsCard key={article.id} article={article} />
                ))}
              </div>
            </>
          )}
        </div>
      </main>
      <EditorialFooter />
      <BottomNavigation />
    </>
  );
}
