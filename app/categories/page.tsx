import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BottomNavigation, EditorialFooter, MediaNavbar } from "@/components/news-home";
import { getAllCategories } from "@/lib/editorial-taxonomy";
import { getGoogleNewsDigest } from "@/lib/googleNews";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Rubriques - Bobo News",
  description: "Toutes les rubriques de Bobo News : France, International, Business, Tech, Crypto, Sport, Politique, Science, Sante, Immobilier et Culture.",
  alternates: { canonical: "/categories" },
};

export default async function CategoriesPage() {
  const digest = await getGoogleNewsDigest();
  const categories = getAllCategories();

  return (
    <>
      <MediaNavbar />
      <main id="main-content" className="min-h-screen bg-white">
        <section className="border-b border-[#E5E7EB] bg-[#F8FAFC]">
          <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-8">
            <p className="text-[11px] font-[800] uppercase tracking-[0.28em] text-[#2563EB]">Navigation</p>
            <h1 className="mt-1 font-serif text-[clamp(32px,5vw,52px)] font-[400] text-[#0F172A]">Toutes les rubriques</h1>
            <p className="mt-2 max-w-2xl text-[15px] leading-7 text-[#64748B]">
              Chaque rubrique possede sa palette, ses mots-cles, ses codes visuels et ses controles de coherence.
            </p>
          </div>
        </section>

        <div className="mx-auto max-w-[1200px] px-4 py-10 pb-28 md:px-8 lg:pb-10">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => {
              const count = digest.articles.filter((article) => article.category === category.name).length;
              const Icon = category.icon;
              return (
                <Link
                  key={category.name}
                  href={`/categories/${category.slug}`}
                  className="group relative min-h-[230px] overflow-hidden rounded-2xl p-6 transition hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(15,23,42,.12)]"
                  style={{ background: category.gradient }}
                >
                  <div className="absolute inset-0 opacity-0 transition group-hover:opacity-100" style={{ background: category.overlay }} />
                  <div className="relative flex h-full flex-col">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/14 text-white">
                        <Icon size={22} />
                      </div>
                      <p className="text-[11px] font-[800] text-white/60">
                        {count} article{count !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <h2 className="mt-6 font-serif text-[30px] font-[400] text-white">{category.label}</h2>
                    <p className="mt-2 line-clamp-3 text-[13px] leading-[1.6] text-white/72">{category.description}</p>
                    <div className="mt-auto flex items-center gap-1.5 pt-5 text-[12px] font-[800] text-white">
                      Explorer <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" />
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
