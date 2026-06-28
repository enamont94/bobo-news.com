import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BarChart3, Clock, Flame, HelpCircle, Newspaper, Tags } from "lucide-react";
import { BottomNavigation, EditorialFooter, MediaNavbar } from "@/components/news-home";
import { NewsCard } from "@/components/NewsCard";
import { getAllCategories, getCategoryDefinition } from "@/lib/editorial-taxonomy";
import { getGoogleNewsDigest } from "@/lib/googleNews";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllCategories().map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const definition = getAllCategories().find((category) => category.slug === slug);
  if (!definition) return { title: "Categorie introuvable" };

  return {
    title: `${definition.label} - Bobo News`,
    description: definition.description,
    alternates: { canonical: `/categories/${definition.slug}` },
  };
}

function trendDelta(index: number) {
  return index % 2 === 0 ? `+${18 - index * 2}%` : `+${11 - index}%`;
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const definition = getAllCategories().find((category) => category.slug === slug);

  if (!definition) {
    return (
      <>
        <MediaNavbar />
        <main className="flex min-h-[60vh] items-center justify-center px-4">
          <div className="text-center">
            <h1 className="font-serif text-[40px] text-[#0F172A]">Categorie introuvable</h1>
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

  const digest = await getGoogleNewsDigest();
  const categoryArticles = digest.articles.filter((article) => article.category === definition.name);
  const mostRead = [...categoryArticles].sort((a, b) => b.score - a.score).slice(0, 5);
  const latest = [...categoryArticles].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const tags = definition.keywords.slice(0, 8);
  const Icon = definition.icon;

  return (
    <>
      <MediaNavbar />
      <main id="main-content" className="min-h-screen bg-white">
        <section className="relative overflow-hidden" style={{ background: definition.gradient }}>
          <div className="absolute inset-0 opacity-30" style={{ background: definition.overlay }} />
          <div className="relative mx-auto grid max-w-[1200px] gap-8 px-4 py-12 md:px-8 lg:grid-cols-[1fr_340px] lg:py-16">
            <div>
              <Link
                href="/categories"
                className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-[700] text-white/65 transition hover:text-white"
              >
                <ArrowLeft size={13} />
                Toutes les rubriques
              </Link>
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-white/14 text-white">
                <Icon size={24} />
              </div>
              <p className="text-[11px] font-[800] uppercase tracking-[0.28em] text-white/60">Rubrique</p>
              <h1 className="mt-1 font-serif text-[clamp(38px,6vw,68px)] font-[400] leading-none text-white">
                {definition.label}
              </h1>
              <p className="mt-4 max-w-2xl text-[16px] leading-7 text-white/74">{definition.description}</p>
            </div>

            <aside className="grid gap-3 self-end rounded-2xl border border-white/15 bg-white/10 p-4 text-white backdrop-blur-md">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[10px] font-[800] uppercase tracking-[0.18em] text-white/45">Articles</p>
                  <p className="mt-1 text-[24px] font-[900]">{categoryArticles.length}</p>
                </div>
                <div>
                  <p className="text-[10px] font-[800] uppercase tracking-[0.18em] text-white/45">Tendance</p>
                  <p className="mt-1 text-[24px] font-[900]">+24h</p>
                </div>
                <div>
                  <p className="text-[10px] font-[800] uppercase tracking-[0.18em] text-white/45">Sources</p>
                  <p className="mt-1 text-[24px] font-[900]">{digest.topSources.length}</p>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <div className="mx-auto max-w-[1200px] px-4 py-10 pb-28 md:px-8 lg:pb-14">
          <section className="grid gap-4 md:grid-cols-4">
            {[
              { icon: Newspaper, label: "Dernieres actualites", value: `${latest.length} sujets` },
              { icon: Flame, label: "Plus lus", value: `${mostRead.length} articles` },
              { icon: BarChart3, label: "Evolution 24 h", value: trendDelta(0) },
              { icon: Clock, label: "Mise a jour", value: "Continue" },
            ].map((item) => {
              const ItemIcon = item.icon;
              return (
                <div key={item.label} className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                  <ItemIcon size={17} style={{ color: definition.color }} />
                  <p className="mt-3 text-[11px] font-[800] uppercase tracking-[0.16em] text-[#94A3B8]">{item.label}</p>
                  <p className="mt-1 text-[18px] font-[900] text-[#0F172A]">{item.value}</p>
                </div>
              );
            })}
          </section>

          {categoryArticles.length === 0 ? (
            <div className="flex min-h-[40vh] flex-col items-center justify-center text-center">
              <p className="text-[14px] text-[#94A3B8]">Aucun article disponible dans cette rubrique pour le moment.</p>
              <p className="mt-1 text-[12px] text-[#CBD5E1]">Revenez dans quelques minutes.</p>
              <Link href="/" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-5 py-2.5 text-[13px] font-[700] text-white transition hover:bg-[#2563EB]">
                Retour a l'accueil <ArrowRight size={13} />
              </Link>
            </div>
          ) : (
            <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
              <section>
                <div className="mb-8 flex items-end justify-between border-b-2 pb-4" style={{ borderColor: definition.color }}>
                  <div>
                    <p className="text-[10px] font-[800] uppercase tracking-[0.28em]" style={{ color: definition.color }}>
                      Publication continue
                    </p>
                    <h2 className="mt-0.5 text-[22px] font-[800] text-[#0F172A]">Dernieres actualites</h2>
                  </div>
                  <Link href="/" className="hidden text-[12px] font-[700] text-[#94A3B8] transition hover:text-[#0F172A] sm:block">
                    Accueil →
                  </Link>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {latest.map((article) => (
                    <NewsCard key={article.id} article={article} />
                  ))}
                </div>
              </section>

              <aside className="space-y-6 lg:sticky lg:top-[100px] lg:self-start">
                <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                  <div className="mb-4 flex items-center gap-2">
                    <Flame size={16} style={{ color: definition.color }} />
                    <h2 className="text-[16px] font-[900] text-[#0F172A]">Articles les plus lus</h2>
                  </div>
                  <div className="space-y-4">
                    {mostRead.map((article, index) => (
                      <Link key={article.id} href={`/articles/${article.slug}`} className="group grid grid-cols-[28px_1fr] gap-3 border-t border-[#F1F5F9] pt-4 first:border-0 first:pt-0">
                        <span className="font-serif text-[22px] text-[#CBD5E1]">{index + 1}</span>
                        <span className="line-clamp-2 text-[13px] font-[800] leading-snug text-[#0F172A] group-hover:text-[#2563EB]">
                          {article.title}
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                  <div className="mb-4 flex items-center gap-2">
                    <Tags size={16} style={{ color: definition.color }} />
                    <h2 className="text-[16px] font-[900] text-[#0F172A]">Tags populaires</h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <span key={tag} className="rounded-lg px-2.5 py-1 text-[11px] font-[800]" style={{ background: definition.softColor, color: definition.color }}>
                        #{tag}
                      </span>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                  <div className="mb-3 flex items-center gap-2">
                    <HelpCircle size={16} style={{ color: definition.color }} />
                    <h2 className="text-[16px] font-[900] text-[#0F172A]">FAQ</h2>
                  </div>
                  <p className="text-[13px] leading-6 text-[#64748B]">
                    Cette page regroupe les signaux importants de la rubrique, classes par fraicheur,
                    popularite et coherence editoriale.
                  </p>
                </section>
              </aside>
            </div>
          )}
        </div>
      </main>
      <EditorialFooter />
      <BottomNavigation />
    </>
  );
}
