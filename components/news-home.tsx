"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  ChevronRight,
  Home,
  Menu,
  Newspaper,
  Search,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from "lucide-react";
import { FormEvent, useEffect, useState, type ReactNode } from "react";
import type { BreakingItem, EditorialArticle, EditorialCategory } from "@/lib/editorial-service";

/* ─── Types ─── */
type Story = EditorialArticle;

/* ─── Nav config ─── */
const NAV_ITEMS = [
  { label: "France", href: "/categories/france" },
  { label: "International", href: "/categories/international" },
  { label: "Tech", href: "/categories/tech" },
  { label: "Sport", href: "/categories/sport" },
  { label: "Politique", href: "/categories/politique" },
  { label: "Science", href: "/categories/science" },
  { label: "Culture", href: "/categories/culture" },
] as const;

/* ─── MediaNavbar ─────────────────────────────────────────────────────── */
export function MediaNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const today = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const todayCapitalized = today.charAt(0).toUpperCase() + today.slice(1);

  return (
    <>
      <header
        className={[
          "sticky top-0 z-[90] w-full transition-all duration-300",
          scrolled
            ? "bg-white/95 backdrop-blur-xl shadow-[0_1px_24px_rgba(15,23,42,.08)]"
            : "bg-white",
        ].join(" ")}
      >
        {/* Top editorial bar */}
        <div className="hidden border-b border-[#E5E7EB] md:block">
          <div className="mx-auto flex h-9 max-w-[1400px] items-center justify-between px-4 md:px-8">
            <p className="text-[11px] font-[500] text-[#94A3B8]">{todayCapitalized}</p>
            <div className="flex items-center gap-4">
              <Link href="/mentions-legales" className="text-[11px] text-[#CBD5E1] hover:text-[#475569] transition-colors">Mentions légales</Link>
              <Link href="/a-propos" className="text-[11px] text-[#CBD5E1] hover:text-[#475569] transition-colors">À propos</Link>
              <Link href="/contact" className="text-[11px] text-[#CBD5E1] hover:text-[#475569] transition-colors">Contact</Link>
            </div>
          </div>
        </div>

        {/* Main nav */}
        <div className="border-b border-[#E5E7EB]">
          <div className="mx-auto flex h-[64px] max-w-[1400px] items-center gap-6 px-4 md:px-8">
            {/* Logo */}
            <Link
              href="/"
              className="flex shrink-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 rounded-lg"
              onClick={() => setMobileOpen(false)}
            >
              <Image src="/logo.jpeg" alt="Bobo News" width={34} height={34} priority className="rounded-lg" />
              <div className="flex flex-col leading-none">
                <span className="text-[16px] font-[900] tracking-tight text-[#0F172A]">Bobo News</span>
                <span className="hidden text-[9px] font-[600] uppercase tracking-[0.2em] text-[#94A3B8] sm:block">L'actualité essentielle</span>
              </div>
            </Link>

            {/* Divider */}
            <div className="hidden h-8 w-px bg-[#E5E7EB] lg:block" />

            {/* Desktop nav */}
            <nav className="hidden flex-1 items-center gap-0.5 lg:flex" aria-label="Navigation principale">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-2 text-[13px] font-[600] text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            {/* Actions */}
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <Link
                href="/recherche"
                aria-label="Rechercher"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#94A3B8] transition hover:text-[#0F172A]"
              >
                <Search size={17} />
              </Link>
              <Link
                href="/#newsletter"
                className="hidden items-center gap-2 rounded-xl border border-[#0F172A] bg-[#0F172A] px-4 py-2 text-[12px] font-[700] text-white transition hover:bg-[#2563EB] hover:border-[#2563EB] md:flex"
              >
                <Sparkles size={13} />
                Newsletter
              </Link>
              {/* Hamburger */}
              <button
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#475569] transition hover:bg-[#F8FAFC] hover:text-[#0F172A] lg:hidden"
                aria-label={mobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen((v) => !v)}
                type="button"
              >
                {mobileOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-[88] bg-black/30 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.nav
              className="fixed top-[72px] right-0 left-0 z-[89] border-b border-[#E5E7EB] bg-white px-4 pb-5 pt-3 shadow-xl lg:hidden"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              aria-label="Navigation mobile"
            >
              <div className="grid gap-0.5">
                {NAV_ITEMS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex h-12 items-center rounded-xl px-3 text-[15px] font-[600] text-[#0F172A] transition hover:bg-[#F8FAFC]"
                    onClick={() => setMobileOpen(false)}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
              <div className="mt-4 border-t border-[#E5E7EB] pt-4">
                <Link
                  href="/#newsletter"
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-[14px] font-[700] text-white"
                  onClick={() => setMobileOpen(false)}
                >
                  <Sparkles size={15} />
                  S'abonner à la newsletter
                </Link>
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

/* ─── BottomNavigation (mobile only ≤860px) ──────────────────────────── */
export function BottomNavigation() {
  const items = [
    { Icon: Home, label: "Accueil", href: "/" },
    { Icon: Newspaper, label: "Rubriques", href: "/categories" },
    { Icon: TrendingUp, label: "Tendances", href: "/#trending" },
    { Icon: Search, label: "Recherche", href: "/recherche" },
    { Icon: BookOpen, label: "Brief", href: "/#newsletter" },
  ] as const;

  return (
    <nav
      className="fixed right-3 bottom-3 left-3 z-[100] flex items-center justify-around rounded-2xl border border-[#E5E7EB] bg-white/95 px-2 py-2 shadow-[0_8px_32px_rgba(15,23,42,.12)] backdrop-blur-xl lg:hidden"
      aria-label="Navigation mobile"
    >
      {items.map(({ Icon, label, href }) => (
        <Link
          key={label}
          href={href}
          className="flex min-w-[52px] flex-col items-center gap-0.5 rounded-xl px-2 py-2 text-[10px] font-[600] text-[#94A3B8] transition hover:text-[#2563EB]"
        >
          <Icon size={20} strokeWidth={1.75} />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/* ─── BreakingNews ticker ─────────────────────────────────────────────── */
export function BreakingNews({ items }: { items: BreakingItem[] }) {
  if (items.length === 0) return null;

  return (
    <div className="overflow-hidden border-b border-[#E5E7EB] bg-[#0F172A]" aria-label="Dernières informations">
      <div className="flex items-center">
        <div className="flex shrink-0 items-center gap-2 bg-[#2563EB] px-4 py-2.5">
          <Zap size={13} className="text-white" fill="white" />
          <span className="text-[11px] font-[800] uppercase tracking-[0.2em] text-white">Breaking</span>
        </div>
        <motion.div
          className="flex min-w-max gap-8 px-6"
          animate={{ x: ["0%", "-50%"] }}
          transition={{ duration: 38, ease: "linear", repeat: Infinity }}
        >
          {[...items, ...items].map((item, i) => (
            <Link
              key={`${item.href}-${i}`}
              href={item.href}
              className="py-2.5 text-[13px] font-[500] text-white/80 whitespace-nowrap hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </motion.div>
      </div>
    </div>
  );
}

/* ─── EditorialFooter ─────────────────────────────────────────────────── */
const footerColumns = [
  {
    title: "Rubriques",
    links: [
      { label: "France", href: "/categories/france" },
      { label: "International", href: "/categories/international" },
      { label: "Tech & IA", href: "/categories/tech" },
      { label: "Sport", href: "/categories/sport" },
      { label: "Politique", href: "/categories/politique" },
      { label: "Science", href: "/categories/science" },
      { label: "Culture", href: "/categories/culture" },
    ],
  },
  {
    title: "Formats",
    links: [
      { label: "Newsletter", href: "/#newsletter" },
      { label: "Dernières actus", href: "/#latest" },
      { label: "Trending", href: "/#trending" },
      { label: "Recherche", href: "/recherche" },
      { label: "RSS", href: "/rss.xml" },
    ],
  },
  {
    title: "Média",
    links: [
      { label: "À propos", href: "/a-propos" },
      { label: "Contact", href: "/contact" },
      { label: "Publicité", href: "/contact" },
      { label: "Mentions légales", href: "/mentions-legales" },
      { label: "Confidentialité", href: "/politique-confidentialite" },
      { label: "Plan du site", href: "/plan-du-site" },
    ],
  },
] as const;

export function EditorialFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#0B1220] text-white">
      <div className="mx-auto max-w-[1400px] px-4 py-16 md:px-8">
        {/* Top grid */}
        <div className="grid gap-12 lg:grid-cols-[1.5fr_repeat(3,1fr)]">
          {/* Brand col */}
          <div>
            <Link href="/" className="inline-flex items-center gap-3">
              <Image src="/logo.jpeg" alt="Bobo News" width={40} height={40} className="rounded-xl" />
              <span className="text-[18px] font-[800] tracking-tight text-white">Bobo News</span>
            </Link>
            <p className="mt-5 max-w-[280px] text-[14px] leading-7 text-white/50">
              Média numérique français premium. L'information essentielle, sourcée, vérifiée et pensée pour aller vite.
            </p>
            <div className="mt-6 flex gap-3">
              {["LinkedIn", "X", "Instagram"].map((s) => (
                <a
                  key={s}
                  href="/contact"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-[11px] font-[700] text-white/50 transition hover:border-white/30 hover:text-white"
                >
                  {s[0]}
                </a>
              ))}
            </div>
          </div>

          {/* Nav columns */}
          {footerColumns.map((col) => (
            <div key={col.title}>
              <h3 className="mb-4 text-[12px] font-[700] uppercase tracking-[0.18em] text-white/40">
                {col.title}
              </h3>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-[14px] font-[500] text-white/60 transition hover:text-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-[13px] text-white/30 sm:flex-row">
          <p>© {new Date().getFullYear()} Bobo News. Tous droits réservés.</p>
          <p>Média IA supervisé par la rédaction</p>
        </div>
      </div>
    </footer>
  );
}

/* ─── Newsletter (from news-home, used in inner pages) ───────────────── */
export function Newsletter() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatus("error");
      setMessage("Entrez une adresse email valide.");
      return;
    }
    setStatus("loading");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const payload = (await res.json()) as { message?: string };
      if (!res.ok) throw new Error(payload.message ?? "Inscription impossible.");
      setStatus("success");
      setMessage(payload.message ?? "Inscription confirmée.");
      setEmail("");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Inscription impossible.");
    }
  }

  return (
    <section
      id="newsletter"
      className="relative overflow-hidden rounded-2xl bg-[#0B1220] px-8 py-14 md:px-14"
    >
      {/* Background glow */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-[#2563EB]/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 -bottom-20 h-48 w-48 rounded-full bg-[#2563EB]/15 blur-3xl" />

      <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
        <div>
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5">
            <Sparkles size={13} className="text-[#93C5FD]" />
            <span className="text-[11px] font-[700] uppercase tracking-[0.18em] text-[#93C5FD]">Newsletter</span>
          </div>
          <h2 className="text-[clamp(32px,4vw,52px)] font-[800] leading-[1.02] text-white">
            L'info essentielle<br />avant qu'elle devienne évidente.
          </h2>
          <p className="mt-4 text-[16px] leading-7 text-white/60">
            Un brief matinal concis, sourcé, supervisé et pensé pour les lecteurs qui décident vite.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
          <label className="sr-only" htmlFor="newsletter-email-footer">Adresse email</label>
          <input
            id="newsletter-email-footer"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); if (status !== "idle") { setStatus("idle"); setMessage(""); } }}
            placeholder="prenom@entreprise.com"
            disabled={status === "loading"}
            aria-invalid={status === "error"}
            aria-describedby="nl-footer-msg"
            className="h-[50px] w-full rounded-xl border border-white/15 bg-white/8 px-4 text-[14px] text-white placeholder:text-white/35 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 disabled:opacity-60"
          />
          <button
            type="submit"
            aria-busy={status === "loading"}
            disabled={status === "loading"}
            className="h-[50px] rounded-xl bg-[#2563EB] text-[14px] font-[700] text-white transition hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {status === "loading" ? "Inscription…" : "Recevoir le brief"}
          </button>
          {message && (
            <p
              id="nl-footer-msg"
              role={status === "error" ? "alert" : "status"}
              className={`text-[13px] font-[500] ${status === "error" ? "text-red-400" : "text-emerald-400"}`}
            >
              {message}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}

/* ─── Legacy exports (used in older inner pages) ─── */
export function HeroNews({ article, secondary }: { article: Story; secondary: Story[] }) {
  return (
    <section className="ed-shell ed-hero" aria-labelledby="hero-title">
      <article className="ed-hero-lead">
        <div className="ed-hero-copy">
          <div className="ed-meta">
            <span>{article.category}</span>
            <span>{article.date}</span>
            <span>{article.readTime}</span>
          </div>
          <h1 id="hero-title">{article.title}</h1>
          <p>{article.excerpt}</p>
          <Link className="ed-primary-link" href={article.href || `/articles/${article.slug}`}>
            Lire l'analyse <ChevronRight size={16} />
          </Link>
        </div>
        <Link className="ed-hero-image" href={article.href || `/articles/${article.slug}`} aria-label={article.title}>
          <Image src={article.image} alt="" width={1500} height={1100} priority sizes="(max-width:1180px) 100vw,52vw" />
        </Link>
      </article>
      <aside className="ed-hero-rail" aria-label="Articles récents">
        <div className="ed-rail-title"><span>Récents</span><h2>3 articles</h2></div>
        {secondary.slice(0, 3).map((s) => (
          <Link className="ed-mini-story" href={s.href || `/articles/${s.slug}`} key={s.editorialId}>
            <span>{s.category}</span>
            <h3>{s.title}</h3>
            <small>{s.readTime}</small>
          </Link>
        ))}
      </aside>
    </section>
  );
}

export function ArticleRail({ kicker, title, articles }: { kicker: string; title: string; articles: Story[] }) {
  return (
    <section className="ed-shell ed-section">
      <div className="ed-section-head"><span>{kicker}</span><h2>{title}</h2></div>
      <div className="ed-top-grid">
        {articles.slice(0, 6).map((a, i) => (
          <Link key={a.editorialId} href={a.href || `/articles/${a.slug}`}
            className={`ed-story ed-story-${i === 0 ? "xl" : i < 3 ? "m" : "s"}`}>
            <div className="ed-story-media">
              <Image src={a.image} alt="" width={800} height={600} />
            </div>
            <div className="ed-story-copy">
              <div className="ed-meta"><span>{a.category}</span><span>{a.readTime}</span></div>
              <h3>{a.title}</h3>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function CategoryShowcase({ categories }: { categories: EditorialCategory[] }) {
  return (
    <section className="ed-shell ed-section">
      <div className="ed-section-head"><span>Catégories</span><h2>Rubriques</h2></div>
      <div className="ed-category-grid">
        {categories.slice(0, 7).map((cat) => (
          <Link key={cat.name} className="ed-category-card" href={`/categories/${cat.name.toLowerCase()}`}>
            <div className="ed-category-illustration">
              <Image src={cat.thumbnail} alt="" width={720} height={520} />
            </div>
            <div>
              <span>{cat.articleCount} articles</span>
              <h3>{cat.name}</h3>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function LatestNewsGrid({ articles }: { articles: Story[] }) {
  return (
    <section className="ed-shell ed-section" id="recents">
      <div className="ed-section-head"><span>Latest</span><h2>Publication continue</h2></div>
      <div className="ed-latest-layout">
        <div className="ed-newsroom-feed">
          {articles.slice(0, 8).map((a, i) => (
            <Link key={a.editorialId} className="ed-newsroom-item" href={a.href || `/articles/${a.slug}`}>
              <time>{`${String(8 + i).padStart(2, "0")}:${i % 2 === 0 ? "04" : "37"}`}</time>
              <div><span>{a.category}</span><h3>{a.title}</h3><p>{a.excerpt}</p></div>
              <small>{a.readTime}</small>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function MagazineSection({ kicker, title, articles }: { kicker: string; title: string; articles: Story[] }) {
  return (
    <section className="ed-shell ed-section">
      <div className="ed-section-head"><span>{kicker}</span><h2>{title}</h2></div>
      <div className="ed-magazine-grid">
        {articles.slice(0, 6).map((a, i) => (
          <Link key={a.editorialId} href={a.href || `/articles/${a.slug}`}
            className={`ed-story ${i === 0 ? "ed-story-xxl" : i === 1 ? "ed-story-editorial" : "ed-story-m"}`}>
            <div className="ed-story-media"><Image src={a.image} alt="" width={800} height={600} /></div>
            <div className="ed-story-copy"><div className="ed-meta"><span>{a.category}</span></div><h3>{a.title}</h3></div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function VideoSection({ articles }: { articles: Story[] }) {
  if (articles.length === 0) return null;
  return (
    <section className="ed-shell ed-section">
      <div className="ed-section-head"><span>Vidéos</span><h2>À regarder</h2></div>
      <div className="ed-video-layout">
        {articles.slice(0, 3).map((a, i) => (
          <Link key={a.editorialId} href={a.href || `/articles/${a.slug}`}
            className={`ed-video-card${i === 0 ? " is-featured" : ""}`}>
            <Image src={a.image} alt="" width={800} height={600} />
            <h3>{a.title}</h3>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function PodcastSection() { return null; }
