"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bell,
  Bookmark,
  ChevronRight,
  Mail,
  Menu,
  Moon,
  Play,
  Search,
  Share2,
  Sparkles,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getCategoryDefinition } from "@/lib/editorial-taxonomy";
import type { Article, NewsCategory, NewsDigest } from "@/types/article";

const lockedCategories: NewsCategory[] = ["France", "International", "Tech", "Sport", "Politique", "Science", "Culture"];

const navItems = lockedCategories.map((category) => {
  const definition = getCategoryDefinition(category);
  return { href: `/categories/${definition.slug}`, label: definition.label };
});

const marketSignals = [
  { label: "CAC 40", value: "7 823", change: "+0,42%", positive: true },
  { label: "EUR/USD", value: "1,081", change: "-0,11%", positive: false },
  { label: "BTC", value: "67 420", change: "+2,14%", positive: true },
  { label: "Or", value: "2 341", change: "+0,88%", positive: true },
];

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Aujourd'hui";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Maintenant";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(date);
}

function readingTime(article: Article) {
  return Math.max(2, Math.ceil(`${article.title} ${article.description}`.split(/\s+/).length / 180));
}

function uniqueArticles(articles: Article[]) {
  const seen = new Set<string>();
  return articles.filter((article) => {
    const key = article.slug || article.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function Badge({ children, tone = "blue" }: { children: React.ReactNode; tone?: "blue" | "soft" | "dark" }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-8 items-center rounded-full px-3 text-[12px] font-semibold uppercase tracking-[0.02em]",
        tone === "blue" && "bg-[#2563EB] text-white",
        tone === "soft" && "bg-[#DBEAFE] text-[#1D4ED8]",
        tone === "dark" && "bg-[#0F172A] text-white ring-1 ring-white/15",
      )}
    >
      {children}
    </span>
  );
}

function ArticleImage({
  article,
  priority = false,
  className,
  sizes = "(max-width: 768px) 100vw, 50vw",
}: {
  article: Article;
  priority?: boolean;
  className?: string;
  sizes?: string;
}) {
  const category = getCategoryDefinition(article.category);
  const [failed, setFailed] = useState(false);

  return (
    <div className={cn("relative overflow-hidden bg-[#F8FAFC]", className)} style={{ background: failed ? category.gradient : undefined }}>
      {!failed && article.image ? (
        <Image
          src={article.image}
          alt={article.title}
          fill
          priority={priority}
          loading={priority ? "eager" : "lazy"}
          sizes={sizes}
          unoptimized
          onError={() => setFailed(true)}
          className="object-cover transition duration-200 ease-out group-hover:scale-[1.02]"
        />
      ) : (
        <div className="grid h-full place-items-center bg-[#0F172A] px-6 text-center text-[14px] font-semibold uppercase tracking-[0.02em] text-white">
          {category.label}
        </div>
      )}
    </div>
  );
}

function CategoryBadge({ article, light = false }: { article: Article; light?: boolean }) {
  const category = getCategoryDefinition(article.category);
  return <Badge tone={light ? "dark" : "soft"}>{category.label}</Badge>;
}

function PremiumButton({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost";
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] px-5 text-[14px] font-semibold transition duration-200 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]",
        variant === "primary" && "bg-[#2563EB] text-white hover:bg-[#1D4ED8]",
        variant === "secondary" && "border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#BFDBFE]",
        variant === "ghost" && "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]",
      )}
    >
      {children}
    </Link>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-[100] border-b border-[#E5E7EB] bg-white/82 backdrop-blur-[24px]">
      <div className="mx-auto grid h-[72px] max-w-[1440px] grid-cols-[auto_1fr_auto] items-center gap-4 px-5 md:px-8">
        <Link href="/" aria-label="Bobo News" className="inline-flex items-center gap-3 rounded-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]">
          <span className="relative h-12 w-[84px] shrink-0 overflow-hidden bg-white">
            <Image src="/logo.jpeg" alt="" fill priority sizes="84px" className="scale-[1.18] object-contain" />
          </span>
          <span className="text-[18px] font-semibold tracking-[-0.03em] text-[#0F172A]">Bobo News</span>
        </Link>

        <nav className="hidden justify-center gap-1 lg:flex" aria-label="Navigation principale">
          {navItems.map((item) => (
            <Link key={`${item.href}-${item.label}`} href={item.href} className="rounded-[14px] px-3 py-2 text-[14px] font-medium text-[#475569] transition duration-200 hover:bg-[#F8FAFC] hover:text-[#0F172A]">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center justify-end gap-2">
          <Link aria-label="Recherche" href="/recherche" className="grid h-11 w-11 place-items-center rounded-[14px] text-[#475569] transition hover:bg-[#F8FAFC] hover:text-[#0F172A]">
            <Search size={20} strokeWidth={1.75} />
          </Link>
          <button
            type="button"
            aria-label={dark ? "Mode clair" : "Mode sombre"}
            onClick={() => setDark((value) => !value)}
            className="hidden h-11 w-11 place-items-center rounded-[14px] text-[#475569] transition hover:bg-[#F8FAFC] hover:text-[#0F172A] md:grid"
          >
            {dark ? <Sun size={20} strokeWidth={1.75} /> : <Moon size={20} strokeWidth={1.75} />}
          </button>
          <PremiumButton href="/admin" variant="ghost">Connexion</PremiumButton>
          <div className="hidden md:block">
            <PremiumButton href="#newsletter">Newsletter</PremiumButton>
          </div>
          <button
            type="button"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="grid h-11 w-11 place-items-center rounded-[14px] text-[#0F172A] transition hover:bg-[#F8FAFC] lg:hidden"
          >
            {open ? <X size={22} strokeWidth={1.75} /> : <Menu size={22} strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {open ? (
        <nav className="border-t border-[#E5E7EB] bg-white px-5 py-4 lg:hidden" aria-label="Navigation mobile">
          <div className="grid gap-1">
            {navItems.map((item) => (
              <Link key={`${item.href}-${item.label}-mobile`} href={item.href} onClick={() => setOpen(false)} className="rounded-[14px] px-3 py-3 text-[16px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]">
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      ) : null}
    </header>
  );
}

function Hero({ hero, related }: { hero: Article; related: Article[] }) {
  return (
    <section className="mx-auto max-w-[1440px] px-5 pb-16 pt-8 md:px-8 md:pb-24 md:pt-12">
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="group relative overflow-hidden rounded-[24px] bg-[#0F172A]">
        <div className="relative aspect-[16/9] min-h-[540px] md:min-h-[640px]">
          <ArticleImage article={hero} priority className="absolute inset-0" sizes="100vw" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(2,6,23,.18),rgba(2,6,23,.76)),linear-gradient(90deg,rgba(2,6,23,.62),rgba(2,6,23,.18))]" />
          <div className="absolute inset-x-0 bottom-0 grid gap-5 p-4 md:p-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
            <div className="max-w-[940px] rounded-[24px] border border-white/12 bg-[#020617]/88 p-5 text-white shadow-sm backdrop-blur-[18px] md:p-7">
              <CategoryBadge article={hero} light />
              <h1 className="mt-5 text-[clamp(48px,6vw,64px)] font-bold leading-[1.2] tracking-[-0.03em] text-white">{hero.title}</h1>
              <p className="mt-5 max-w-[760px] text-[18px] leading-[1.7] text-slate-200">{hero.description}</p>
              <div className="mt-7 flex flex-wrap items-center gap-3 text-[14px] font-medium tracking-[0.02em] text-slate-300">
                <span>{formatDate(hero.publishedAt)}</span>
                <span aria-hidden="true">/</span>
                <span>{readingTime(hero)} min</span>
                <span aria-hidden="true">/</span>
                <span>{hero.source}</span>
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <PremiumButton href={`/articles/${hero.slug}`}>Lire l'article <ArrowRight size={18} strokeWidth={1.75} /></PremiumButton>
                <PremiumButton href="/recherche" variant="secondary">Explorer <Search size={18} strokeWidth={1.75} /></PremiumButton>
              </div>
            </div>

            <aside className="rounded-[20px] border border-white/12 bg-[#020617]/88 p-5 text-white shadow-sm backdrop-blur-[18px]" aria-label="Articles a suivre">
              <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.02em] text-slate-200">
                <TrendingUp size={18} strokeWidth={1.75} />
                A suivre
              </div>
              <div className="mt-3 divide-y divide-white/12">
                {related.slice(0, 4).map((article) => (
                  <Link key={article.id} href={`/articles/${article.slug}`} className="group/item block py-4">
                    <h2 className="text-[16px] font-semibold leading-[1.2] text-white transition group-hover/item:text-[#DBEAFE]">{article.title}</h2>
                    <p className="mt-2 text-[12px] font-medium tracking-[0.02em] text-slate-300">{readingTime(article)} min / {article.source}</p>
                  </Link>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </motion.div>
    </section>
  );
}

function SectionHeader({ label, title, description }: { label: string; title: string; description?: string }) {
  return (
    <div className="mb-8 grid gap-4 md:grid-cols-[minmax(0,1fr)_420px] md:items-end">
      <div>
        <p className="text-[12px] font-semibold uppercase tracking-[0.02em] text-[#2563EB]">{label}</p>
        <h2 className="mt-3 text-[36px] font-bold leading-[1.2] tracking-[-0.03em] text-[#0F172A]">{title}</h2>
      </div>
      {description ? <p className="text-[16px] leading-[1.7] text-[#475569]">{description}</p> : null}
    </div>
  );
}

function ArticleCard({ article, large = false }: { article: Article; large?: boolean }) {
  return (
    <Link
      href={`/articles/${article.slug}`}
      className={cn(
        "group overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[#BFDBFE] hover:shadow-md",
        large && "md:col-span-2",
      )}
    >
      <ArticleImage article={article} className={large ? "aspect-[16/9]" : "aspect-[16/10]"} />
      <div className="p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge article={article} />
          <span className="text-[12px] font-medium tracking-[0.02em] text-[#64748B]">{formatDate(article.publishedAt)}</span>
          <span className="text-[12px] font-medium tracking-[0.02em] text-[#64748B]">{readingTime(article)} min</span>
        </div>
        <h3 className={cn("mt-4 font-bold leading-[1.2] tracking-[-0.03em] text-[#0F172A] transition group-hover:text-[#2563EB]", large ? "text-[28px]" : "text-[22px]")}>{article.title}</h3>
        <p className="mt-3 line-clamp-3 text-[16px] leading-[1.7] text-[#475569]">{article.description}</p>
      </div>
    </Link>
  );
}

function LatestList({ articles }: { articles: Article[] }) {
  return (
    <section className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <SectionHeader label="Edition" title="La selection essentielle" description="Une grille claire pour scanner les sujets importants sans perdre la profondeur editoriale." />
        <div className="grid gap-6 md:grid-cols-3">
          {articles.slice(0, 7).map((article, index) => (
            <ArticleCard key={article.id} article={article} large={index === 0} />
          ))}
        </div>
      </div>
      <Sidebar articles={articles.slice(7, 13)} />
    </section>
  );
}

function Sidebar({ articles }: { articles: Article[] }) {
  return (
    <aside className="grid gap-5 lg:sticky lg:top-28 lg:self-start" aria-label="Sidebar editoriale">
      <div className="rounded-[20px] border border-[#E2E8F0] bg-white p-5">
        <div className="flex items-center gap-2">
          <Sparkles className="text-[#2563EB]" size={20} strokeWidth={1.75} />
          <h2 className="text-[18px] font-bold leading-[1.2] tracking-[-0.03em] text-[#0F172A]">Resume IA</h2>
        </div>
        <p className="mt-4 text-[15px] leading-[1.7] text-[#475569]">
          Les signaux dominants de l'edition: technologie, marches, geopolitique et politiques publiques. Chaque sujet est priorise selon sa clarte, son impact et la fiabilite de la source.
        </p>
      </div>

      <div className="rounded-[20px] border border-[#E2E8F0] bg-white p-5">
        <div className="flex items-center gap-2">
          <Bell className="text-[#2563EB]" size={20} strokeWidth={1.75} />
          <h2 className="text-[18px] font-bold leading-[1.2] tracking-[-0.03em] text-[#0F172A]">Tendances</h2>
        </div>
        <div className="mt-3 divide-y divide-[#E2E8F0]">
          {articles.slice(0, 5).map((article, index) => (
            <Link key={article.id} href={`/articles/${article.slug}`} className="grid grid-cols-[28px_1fr] gap-3 py-4">
              <span className="text-[14px] font-semibold text-[#94A3B8]">{String(index + 1).padStart(2, "0")}</span>
              <span className="text-[15px] font-semibold leading-[1.35] text-[#0F172A] hover:text-[#2563EB]">{article.title}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="rounded-[20px] border border-[#E2E8F0] bg-[#F8FAFC] p-5">
        <p className="text-[12px] font-semibold uppercase tracking-[0.02em] text-[#64748B]">Partenaire</p>
        <h2 className="mt-3 text-[18px] font-bold leading-[1.2] tracking-[-0.03em] text-[#0F172A]">Veille native, sans interruption.</h2>
        <p className="mt-3 text-[14px] leading-[1.7] text-[#64748B]">Un emplacement discret pour les annonces editoriales et contenus sponsorises verifies.</p>
      </div>
    </aside>
  );
}

function CategoryGrid() {
  return (
    <section className="bg-[#F8FAFC] py-16 md:py-24">
      <div className="mx-auto max-w-[1440px] px-5 md:px-8">
        <SectionHeader label="Rubriques" title="Une architecture claire pour tout comprendre" description="Les categories structurent l'attention: actualite chaude, analyse, economie et usages." />
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {lockedCategories.map((name) => {
            const category = getCategoryDefinition(name);
            const Icon = category.icon;
            return (
              <Link key={category.slug} href={`/categories/${category.slug}`} className="group rounded-[20px] border border-[#E2E8F0] bg-white p-6 transition duration-200 hover:-translate-y-0.5 hover:border-[#BFDBFE] hover:shadow-md">
                <span className="grid h-12 w-12 place-items-center rounded-[16px] bg-[#DBEAFE] text-[#2563EB]">
                  <Icon size={22} strokeWidth={1.75} />
                </span>
                <h3 className="mt-5 text-[22px] font-bold leading-[1.2] tracking-[-0.03em] text-[#0F172A]">{category.label}</h3>
                <p className="mt-3 text-[15px] leading-[1.7] text-[#475569]">{category.description}</p>
                <span className="mt-5 inline-flex items-center gap-1 text-[14px] font-semibold text-[#2563EB]">
                  Explorer <ChevronRight size={16} strokeWidth={1.75} />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Timeline({ articles }: { articles: Article[] }) {
  return (
    <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24">
      <SectionHeader label="En continu" title="Chronologie de l'edition" description="Heures, sources et priorites sont alignees pour une lecture rapide." />
      <div className="overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-white">
        {articles.slice(0, 8).map((article) => (
          <Link key={article.id} href={`/articles/${article.slug}`} className="group grid gap-4 border-b border-[#E2E8F0] p-5 last:border-b-0 md:grid-cols-[92px_160px_1fr_auto] md:items-center">
            <time className="text-[16px] font-semibold tabular-nums text-[#0F172A]">{formatTime(article.publishedAt)}</time>
            <CategoryBadge article={article} />
            <div>
              <h3 className="text-[18px] font-semibold leading-[1.2] tracking-[-0.03em] text-[#0F172A] transition group-hover:text-[#2563EB]">{article.title}</h3>
              <p className="mt-2 line-clamp-2 text-[14px] leading-[1.7] text-[#64748B]">{article.description}</p>
            </div>
            <span className="text-[13px] font-medium tracking-[0.02em] text-[#64748B]">{article.source}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function MediaSection({ video }: { video: Article }) {
  return (
    <section className="bg-[#020617] py-16 text-white md:py-24">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-5 md:px-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Link href={`/articles/${video.slug}`} className="group overflow-hidden rounded-[20px] border border-white/10 bg-white/5">
          <div className="relative aspect-video">
            <ArticleImage article={video} className="absolute inset-0" sizes="(max-width: 1024px) 100vw, 70vw" />
            <span className="absolute left-6 top-6 grid h-14 w-14 place-items-center rounded-full bg-white text-[#0F172A]">
              <Play size={22} fill="currentColor" strokeWidth={1.75} />
            </span>
          </div>
          <div className="p-6">
            <Badge tone="dark">Video</Badge>
            <h2 className="mt-4 text-[28px] font-bold leading-[1.2] tracking-[-0.03em] text-white group-hover:text-[#DBEAFE]">{video.title}</h2>
          </div>
        </Link>
        <div className="grid content-start gap-5">
          <div className="rounded-[20px] border border-white/10 bg-white/5 p-6">
            <h2 className="text-[22px] font-bold leading-[1.2] tracking-[-0.03em] text-white">Resume IA</h2>
            <p className="mt-4 text-[16px] leading-[1.7] text-slate-300">Les points cles sont synthetises avant lecture longue, avec chapitrage, transcription et partage prepares pour le format video.</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {marketSignals.map((signal) => (
              <div key={signal.label} className="rounded-[20px] border border-white/10 bg-white/5 p-5">
                <p className="text-[12px] font-semibold uppercase tracking-[0.02em] text-slate-400">{signal.label}</p>
                <p className="mt-3 text-[22px] font-semibold tabular-nums text-white">{signal.value}</p>
                <p className={cn("mt-1 text-[13px] font-semibold", signal.positive ? "text-[#22C55E]" : "text-[#EF4444]")}>{signal.change}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Newsletter() {
  return (
    <section id="newsletter" className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24">
      <div className="grid gap-8 rounded-[24px] bg-[linear-gradient(135deg,#2563EB,#1D4ED8)] p-6 text-white md:p-10 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-center">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.02em] text-[#DBEAFE]">Newsletter</p>
          <h2 className="mt-4 max-w-3xl text-[clamp(42px,5vw,56px)] font-bold leading-[1.2] tracking-[-0.03em] text-white">Le briefing qui garde seulement l'essentiel.</h2>
          <p className="mt-5 max-w-2xl text-[18px] leading-[1.7] text-blue-100">Une edition courte, supervisee, lisible en 8 minutes. Sources, contexte et signaux faibles avant le bruit.</p>
          <div className="mt-7 flex flex-wrap gap-3 text-[13px] font-medium text-blue-100">
            <span>35k lecteurs</span>
            <span>/</span>
            <span>6h30 chaque matin</span>
            <span>/</span>
            <span>Desinscription en un clic</span>
          </div>
        </div>
        <form className="rounded-[20px] border border-white/18 bg-white/10 p-5 backdrop-blur-[24px]" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor="newsletter-email" className="text-[14px] font-semibold text-white">Adresse email</label>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
            <input
              id="newsletter-email"
              type="email"
              required
              placeholder="prenom@exemple.com"
              className="min-h-12 rounded-[14px] border border-white bg-white px-4 text-[16px] text-[#0F172A] outline-none placeholder:text-[#64748B] focus:border-[#DBEAFE]"
            />
            <button type="submit" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-white px-5 text-[14px] font-semibold text-[#2563EB] transition duration-200 hover:-translate-y-0.5">
              <Mail size={18} strokeWidth={1.75} />
              S'inscrire
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

function Footer() {
  const columns = [
    { title: "Navigation", links: ["Accueil", "Recherche", "Categories", "Newsletter"] },
    { title: "Rubriques", links: lockedCategories },
    { title: "Legal", links: ["Contact", "Mentions legales", "Confidentialite", "RSS"] },
  ];

  return (
    <footer className="bg-[#020617] text-white">
      <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <Link href="/" className="text-[22px] font-bold tracking-[-0.03em] text-white">Bobo News</Link>
            <p className="mt-5 max-w-sm text-[15px] leading-[1.7] text-slate-400">Media premium francais pour lire vite, comprendre juste et garder une confiance editoriale elevee.</p>
            <div className="mt-6 flex gap-2">
              {[Search, Bookmark, Share2].map((Icon, index) => (
                <span key={index} className="grid h-10 w-10 place-items-center rounded-[14px] border border-white/10 text-slate-300">
                  <Icon size={18} strokeWidth={1.75} />
                </span>
              ))}
            </div>
          </div>
          {columns.map((column) => (
            <div key={column.title}>
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.02em] text-slate-500">{column.title}</h3>
              <ul className="mt-5 grid gap-3">
                {column.links.map((label) => (
                  <li key={label}>
                    <Link href={footerHref(label)} className="text-[14px] font-medium text-slate-300 transition hover:text-white">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 text-[13px] text-slate-500 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Bobo News. Tous droits reserves.</p>
          <p>Sources conservees / IA assistee / Edition supervisee</p>
        </div>
      </div>
    </footer>
  );
}

function footerHref(label: string) {
  if (label === "Contact") return "/contact";
  if (label === "RSS") return "/rss.xml";
  if (label === "Recherche") return "/recherche";
  if (label === "Categories") return "/categories";
  if (label === "Newsletter") return "#newsletter";
  if (label === "Accueil") return "/";
  const category = getCategoryDefinition(label);
  return `/categories/${category.slug}`;
}

export function PremiumHomepage({ digest }: { digest: NewsDigest }) {
  const hero = digest.hero;
  const articles = useMemo(() => uniqueArticles(digest.articles), [digest.articles]);
  const pool = hero ? articles.filter((article) => article.id !== hero.id) : articles;
  const latest = digest.latest.length > 0 ? uniqueArticles(digest.latest) : pool;

  if (!hero) {
    return (
      <>
        <Header />
        <main id="main-content" className="grid min-h-[70vh] place-items-center bg-white px-5">
          <div className="max-w-xl text-center">
            <Badge tone="soft">Edition indisponible</Badge>
            <h1 className="mt-5 text-[48px] font-bold leading-[1.2] tracking-[-0.03em] text-[#0F172A]">Aucune actualite a afficher</h1>
            <p className="mt-5 text-[18px] leading-[1.7] text-[#475569]">Le flux d'actualite ne renvoie aucun article pour le moment.</p>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <main id="main-content" className="bg-white">
        {digest.fromCache ? (
          <div className="border-b border-[#FDE68A] bg-[#FFFBEB] px-5 py-3 text-center text-[14px] font-medium text-[#92400E]" role="status">
            Flux temporairement inaccessible: derniere edition affichee.
          </div>
        ) : null}
        <Hero hero={hero} related={pool} />
        <LatestList articles={pool.length > 0 ? pool : [hero]} />
        <CategoryGrid />
        <Timeline articles={latest.length > 0 ? latest : pool} />
        <MediaSection video={pool[8] ?? pool[0] ?? hero} />
        <Newsletter />
      </main>
      <Footer />
    </>
  );
}
