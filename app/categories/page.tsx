import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BottomNavigation, EditorialFooter, MediaNavbar } from "@/components/news-home";
import { getGoogleNewsDigest } from "@/lib/googleNews";
import type { NewsCategory } from "@/types/article";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Rubriques — Bobo News",
  description: "Toutes les rubriques de Bobo News : France, International, Tech, Sport, Politique, Science, Culture.",
  alternates: { canonical: "/categories" },
};

const CATEGORIES: { name: NewsCategory; color: string; gradient: string; description: string }[] = [
  { name: "France",        color: "#2563EB", gradient: "linear-gradient(135deg,#1e3a8a,#2563eb)", description: "Actualité nationale et société française." },
  { name: "International", color: "#0F172A", gradient: "linear-gradient(135deg,#0f172a,#334155)", description: "Diplomatie, conflits et économie mondiale." },
  { name: "Tech",          color: "#7C3AED", gradient: "linear-gradient(135deg,#4c1d95,#7c3aed)", description: "IA, startups, numérique et innovation." },
  { name: "Sport",         color: "#059669", gradient: "linear-gradient(135deg,#064e3b,#059669)", description: "Football, tennis, athlétisme et compétitions." },
  { name: "Politique",     color: "#DC2626", gradient: "linear-gradient(135deg,#7f1d1d,#dc2626)", description: "Vie politique, élections et institutions." },
  { name: "Science",       color: "#0891B2", gradient: "linear-gradient(135deg,#0c4a6e,#0891b2)", description: "Recherche, santé et environnement." },
  { name: "Culture",       color: "#BE185D", gradient: "linear-gradient(135deg,#831843,#be185d)", description: "Cinéma, littérature, musique et art." },
];

export default async function CategoriesPage() {
  const digest = await getGoogleNewsDigest();

  return (
    <>
      <MediaNavbar />
      <main id="main-content" className="min-h-screen bg-white">
        {/* Header */}
        <div className="border-b border-[#E5E7EB] bg-[#F8FAFC]">
          <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-8">
            <p className="text-[11px] font-[800] uppercase tracking-[0.28em] text-[#2563EB]">Navigation</p>
            <h1 className="mt-1 font-serif text-[clamp(32px,5vw,52px)] font-[400] text-[#0F172A]">Toutes les rubriques</h1>
            <p className="mt-2 text-[15px] text-[#64748B]">Suivez l'actualité par domaine, en temps réel.</p>
          </div>
        </div>

        {/* Categories grid */}
        <div className="mx-auto max-w-[1200px] px-4 py-10 pb-28 md:px-8 lg:pb-10">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {CATEGORIES.map((cat) => {
              const count = digest.articles.filter((a) => a.category === cat.name).length;
              return (
                <Link
                  key={cat.name}
                  href={`/categories/${cat.name.toLowerCase()}`}
                  className="group relative overflow-hidden rounded-2xl p-6 transition hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(15,23,42,.12)]"
                  style={{ background: cat.gradient }}
                >
                  <div className="absolute inset-0 bg-black/10 opacity-0 transition group-hover:opacity-100" />
                  <div className="relative">
                    <p className="text-[11px] font-[700] text-white/60">{count} article{count !== 1 ? "s" : ""}</p>
                    <h2 className="mt-1 font-serif text-[28px] font-[400] text-white">{cat.name}</h2>
                    <p className="mt-2 text-[13px] leading-[1.5] text-white/70">{cat.description}</p>
                    <div className="mt-5 flex items-center gap-1.5 text-[12px] font-[700] text-white">
                      Voir les articles <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </main>
      <EditorialFooter />
      <BottomNavigation />
    </>
  );
}
