"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  Bookmark,
  ChevronRight,
  CirclePlay,
  Home,
  LogIn,
  Menu,
  Newspaper,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { FormEvent, type CSSProperties, type ReactNode, useEffect, useState } from "react";
import type { BreakingItem, EditorialArticle, EditorialCategory } from "@/lib/editorial-service";

type Story = EditorialArticle;
type StorySize = "xxl" | "xl" | "l" | "m" | "s" | "vertical" | "horizontal" | "editorial";

const navItems = ["France", "International", "Tech", "Sport", "Politique", "Science", "Culture"];
const railItems = ["Trending", "Les plus lus", "Dernières actus", "Tech", "Sport", "Politique", "Science", "Culture"];
const categoryTone: Record<string, string> = {
  France: "#1D4ED8",
  International: "#0F172A",
  Tech: "#2563EB",
  Sport: "#047857",
  Politique: "#7C3AED",
  Science: "#0891B2",
  Culture: "#BE123C",
};

function useReveal(delay = 0) {
  const reduceMotion = useReducedMotion();

  return {
    initial: reduceMotion ? { opacity: 1 } : { opacity: 0, y: 22, filter: "blur(8px)" },
    whileInView: { opacity: 1, y: 0, filter: "blur(0px)" },
    viewport: { once: true, margin: "-90px" },
    transition: reduceMotion ? { duration: 0 } : { duration: 0.58, delay, ease: "easeOut" as const },
  };
}

function storyHref(article: Story) {
  return article.href || `/articles/${article.slug}`;
}

export function MediaNavbar() {
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsCompact(window.scrollY > 28);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header className={isCompact ? "ed-nav is-compact" : "ed-nav"}>
      <div className="ed-shell ed-nav-inner">
        <Link className="ed-brand" href="/">
          <Image src="/logo.jpeg" alt="" width={42} height={42} priority />
          <span>Bobo News</span>
        </Link>
        <nav aria-label="Navigation principale">
          {navItems.map((item) => (
            <Link href={`/categories/${item.toLowerCase()}`} key={item}>
              {item}
            </Link>
          ))}
        </nav>
        <div className="ed-nav-actions">
          <Link className="ed-search-pill" href="/recherche" aria-label="Rechercher dans Bobo News">
            <Search size={18} strokeWidth={1.75} />
            <span>Recherche</span>
          </Link>
          <Link className="ed-login" href="/admin">
            <LogIn size={17} strokeWidth={1.75} />
            Connexion
          </Link>
        </div>
      </div>
    </header>
  );
}

export function BreakingNews({ items }: { items: BreakingItem[] }) {
  if (items.length === 0) return null;

  return (
    <section className="ed-breaking" aria-label="Dernières informations">
      <div className="ed-breaking-track">
        <strong>Breaking News</strong>
        {[...items, ...items].map((item, index) => (
          <Link href={item.href} key={`${item.href}-${index}`}>
            {item.label}
          </Link>
        ))}
      </div>
    </section>
  );
}

export function HeroNews({ article, secondary }: { article: Story; secondary: Story[] }) {
  return (
    <section className="ed-shell ed-hero">
      <motion.article className="ed-hero-lead" {...useReveal()}>
        <div className="ed-hero-copy">
          <div className="ed-meta">
            <span>{article.category}</span>
            <span>{article.date}</span>
            <span>{article.readTime}</span>
          </div>
          <h1>{article.title}</h1>
          <p>{article.excerpt}</p>
          <div className="ed-trust-strip" aria-label="Signaux de confiance">
            <span>
              <ShieldCheck size={16} /> Sources vérifiées
            </span>
            <span>Humain en contrôle</span>
            <span>Mis à jour {article.date}</span>
          </div>
          <Link className="ed-primary-link" href={storyHref(article)}>
            Lire l'analyse
            <ChevronRight size={18} />
          </Link>
        </div>
        <Link className="ed-hero-image" href={storyHref(article)} aria-label={article.title}>
          <Image src={article.image} alt="" width={1500} height={1100} priority sizes="(max-width: 1180px) 100vw, 52vw" />
        </Link>
      </motion.article>

      <motion.aside className="ed-hero-rail" {...useReveal(0.08)} aria-label="Breaking news">
        <div className="ed-rail-title">
          <span>Breaking</span>
          <h2>3 signaux</h2>
        </div>
        {secondary.slice(0, 3).map((story) => (
          <Link className="ed-mini-story" href={storyHref(story)} key={story.editorialId}>
            <span>{story.category}</span>
            <h3>{story.title}</h3>
            <small>{story.readTime}</small>
          </Link>
        ))}
      </motion.aside>
    </section>
  );
}

export function ArticleRail({ kicker, title, articles }: { kicker: string; title: string; articles: Story[] }) {
  return (
    <EditorialSection kicker={kicker} title={title} intro="Un rythme magazine: une histoire dominante, des angles courts, un contrepoint visuel.">
      <div className="ed-top-grid">
        {articles.slice(0, 6).map((article, index) => (
          <ArticleBlock
            article={article}
            key={`${article.editorialId}-${index}`}
            size={index === 0 ? "xl" : index === 3 ? "vertical" : index === 4 ? "horizontal" : index < 3 ? "m" : "s"}
          />
        ))}
      </div>
    </EditorialSection>
  );
}

export function LatestNewsGrid({ articles }: { articles: Story[] }) {
  return (
    <EditorialSection kicker="Latest" title="Publication continue" intro="Un flux newsroom avec cadence, contexte et signaux de vérification." id="recents">
      <div className="ed-latest-layout">
        <div className="ed-newsroom-feed">
          {articles.slice(0, 8).map((article, index) => (
            <Link className="ed-newsroom-item" href={storyHref(article)} key={`${article.editorialId}-${index}`}>
              <time>{`${String(8 + index).padStart(2, "0")}:${index % 2 === 0 ? "04" : "37"}`}</time>
              <div>
                <span>{article.category}</span>
                <h3>{article.title}</h3>
                <p>{article.excerpt}</p>
              </div>
              <small>{article.readTime}</small>
            </Link>
          ))}
        </div>
        <PremiumSidebar articles={articles.slice(6, 14)} />
      </div>
    </EditorialSection>
  );
}

export function CategoryShowcase({ categories }: { categories: EditorialCategory[] }) {
  return (
    <EditorialSection kicker="Catégories" title="Rubriques en profondeur" intro="Chaque verticale garde son rythme, ses sources et son niveau de contrôle.">
      <div className="ed-category-grid">
        {categories.slice(0, 7).map((category) => (
          <Link
            className="ed-category-card"
            href={`/categories/${category.name.toLowerCase()}`}
            key={category.name}
            style={{ "--category-tone": categoryTone[category.name] ?? "#1D4ED8" } as CSSProperties}
          >
            <div className="ed-category-illustration">
              <Image src={category.thumbnail} alt="" width={720} height={520} sizes="(max-width: 860px) 82vw, (max-width: 1180px) 42vw, 22vw" />
            </div>
            <div>
              <span>{category.articleCount} articles</span>
              <h3>{category.name}</h3>
              <p>{category.latestArticle.title}</p>
            </div>
          </Link>
        ))}
      </div>
    </EditorialSection>
  );
}

export function MagazineSection({ kicker, title, articles }: { kicker: string; title: string; articles: Story[] }) {
  return (
    <EditorialSection kicker={kicker} title={title} intro="Des choix plus lents, plus assumés, pensés comme une double-page.">
      <div className="ed-magazine-grid">
        {articles.slice(0, 6).map((article, index) => (
          <ArticleBlock article={article} size={index === 0 ? "xxl" : index === 1 ? "editorial" : index < 4 ? "m" : "s"} key={`${kicker}-${article.editorialId}-${index}`} />
        ))}
      </div>
    </EditorialSection>
  );
}

export function VideoSection({ articles }: { articles: Story[] }) {
  if (articles.length === 0) return null;

  return (
    <EditorialSection kicker="Vidéos" title="À regarder" intro="Un vrai module lecteur: durée, badge, progression et bouton play lisible.">
      <div className="ed-video-layout">
        {articles.slice(0, 4).map((article, index) => (
          <Link className={index === 0 ? "ed-video-card is-featured" : "ed-video-card"} href={storyHref(article)} key={`video-${article.editorialId}-${index}`}>
            <Image src={article.image} alt="" width={1000} height={1180} sizes={index === 0 ? "(max-width: 860px) 100vw, 56vw" : "(max-width: 860px) 100vw, 24vw"} />
            <span>
              <Play size={20} fill="currentColor" />
            </span>
            <small>{index === 0 ? "Grand format" : "Vidéo"} · {index === 0 ? "18:42" : "06:15"}</small>
            <h3>{article.title}</h3>
            <i aria-hidden="true" />
          </Link>
        ))}
      </div>
    </EditorialSection>
  );
}

export function PodcastSection() {
  const podcasts = [
    ["Le Brief Bobo", "12 min", "L'essentiel du matin, sans bruit."],
    ["Tech & Science", "24 min", "Les signaux faibles qui comptent pour les décideurs."],
    ["Grand Angle", "31 min", "Une conversation longue pour comprendre un dossier."],
  ];

  return (
    <EditorialSection kicker="Podcasts" title="À écouter">
      <div className="ed-podcast-grid">
        {podcasts.map(([name, duration, description], index) => (
          <article key={name}>
            <button type="button" aria-label={`Écouter ${name}`}>
              <Play size={18} fill="currentColor" />
            </button>
            <div>
              <h3>{name}</h3>
              <p>{description}</p>
              <div className="ed-waveform" aria-hidden="true">
                {Array.from({ length: 18 }, (_, barIndex) => (
                  <i key={barIndex} style={{ height: `${10 + ((barIndex + index) % 6) * 5}px` }} />
                ))}
              </div>
              <span>{duration} · {`${12 + index * 7}k écoutes`}</span>
            </div>
          </article>
        ))}
      </div>
    </EditorialSection>
  );
}

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

    if (!trimmedEmail || !isValidEmail) {
      setStatus("error");
      setMessage(!trimmedEmail ? "Indiquez votre adresse email pour vous inscrire." : "Entrez une adresse email valide.");
      return;
    }

    setStatus("loading");
    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail }),
      });
      const payload = (await response.json()) as { message?: string };

      if (!response.ok) throw new Error(payload.message ?? "Inscription impossible pour le moment.");

      setStatus("success");
      setMessage(payload.message ?? "Inscription confirmée. Vous recevrez le prochain brief.");
      setEmail("");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Inscription impossible pour le moment.");
    }
  }

  const hasError = status === "error";

  return (
    <section className="ed-shell ed-newsletter" id="newsletter">
      <div className="ed-newsletter-art" aria-hidden="true">
        <div className="ed-newsletter-device">
          <Sparkles size={30} />
          <span>Daily Brief</span>
        </div>
      </div>
      <div>
        <span>Newsletter</span>
        <h2>L'info essentielle avant qu'elle devienne évidente.</h2>
        <p>Un brief matinal concis, sourcé, supervisé et pensé pour les lecteurs qui décident vite.</p>
      </div>
      <form onSubmit={handleSubmit} noValidate>
        <label className="sr-only" htmlFor="newsletter-email">
          Adresse email
        </label>
        <input
          aria-describedby="newsletter-message"
          aria-invalid={hasError}
          autoComplete="email"
          disabled={status === "loading"}
          id="newsletter-email"
          onChange={(event) => {
            setEmail(event.target.value);
            if (status !== "idle") {
              setStatus("idle");
              setMessage("");
            }
          }}
          placeholder="prenom@entreprise.com"
          type="email"
          value={email}
        />
        <button aria-busy={status === "loading"} disabled={status === "loading"} type="submit">
          {status === "loading" ? "Inscription..." : "Recevoir le brief"}
        </button>
        <p className={hasError ? "ed-form-message is-error" : "ed-form-message"} id="newsletter-message" role={hasError ? "alert" : "status"}>
          {message}
        </p>
      </form>
    </section>
  );
}

export function EditorialFooter() {
  const columns = [
    ["Média", "À propos", "Méthodologie", "Comment fonctionne l'IA", "Équipe", "Presse"],
    ["Rubriques", "France", "International", "Tech", "Sport", "Politique", "Science", "Culture"],
    ["Formats", "Newsletter", "Vidéos", "Podcasts", "API", "RSS"],
    ["Réseaux", "LinkedIn", "X", "YouTube", "Instagram", "Flux RSS"],
  ];

  return (
    <footer className="ed-footer">
      <div className="ed-shell ed-footer-grid">
        <div className="ed-footer-lead">
          <Link className="ed-brand" href="/">
            <Image src="/logo.jpeg" alt="" width={42} height={42} />
            <span>Bobo News</span>
          </Link>
          <p>Un média IA francophone où la vitesse sert la clarté, et où l'humain garde la responsabilité éditoriale.</p>
          <small>© 2026 Bobo News. Tous droits réservés.</small>
        </div>
        {columns.map(([title, ...links]) => (
          <div className="ed-footer-column" key={title}>
            <h3>{title}</h3>
            {links.map((link) => (
              <Link href={footerHref(link)} key={link}>
                {link}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </footer>
  );
}

export function BottomNavigation() {
  const items = [
    [Home, "Accueil", "/"],
    [Menu, "Rubriques", "/categories"],
    [Newspaper, "Récents", "/#recents"],
    [Search, "Recherche", "/recherche"],
    [Bookmark, "Brief", "/#newsletter"],
  ] as const;

  return (
    <nav className="ed-bottom-nav" aria-label="Navigation mobile">
      {items.map(([Icon, label, href]) => (
        <Link href={href} key={label}>
          <Icon size={18} strokeWidth={1.75} />
          {label}
        </Link>
      ))}
    </nav>
  );
}

function EditorialSection({ kicker, title, intro, children, id }: { kicker: string; title: string; intro?: string; children: ReactNode; id?: string }) {
  return (
    <motion.section className="ed-shell ed-section" id={id} {...useReveal()}>
      <div className="ed-section-head">
        <span>{kicker}</span>
        <h2>{title}</h2>
        {intro ? <p>{intro}</p> : null}
      </div>
      {children}
    </motion.section>
  );
}

function ArticleBlock({ article, size = "m" }: { article: Story; size?: StorySize }) {
  const isLarge = size === "xxl" || size === "xl" || size === "l" || size === "editorial";

  return (
    <Link className={`ed-story ed-story-${size}`} href={storyHref(article)}>
      <div className="ed-story-media">
        <Image src={article.image} alt="" width={1000} height={720} sizes={isLarge ? "(max-width: 860px) 100vw, 50vw" : "(max-width: 860px) 78vw, 25vw"} />
      </div>
      <div className="ed-story-copy">
        <div className="ed-meta">
          <span>{article.category}</span>
          <span>{article.readTime}</span>
          {article.badge ? <small>{article.badge}</small> : null}
        </div>
        <h3>{article.title}</h3>
        {size !== "s" ? <p>{article.excerpt}</p> : null}
      </div>
    </Link>
  );
}

function PremiumSidebar({ articles }: { articles: Story[] }) {
  const moduleArticles = railItems
    .map((label, index) => ({
      label,
      article: articles[index % Math.max(articles.length, 1)],
    }))
    .filter((item) => item.article);

  return (
    <aside className="ed-sidebar" aria-label="Modules éditoriaux">
      <section>
        <div className="ed-sidebar-title">
          <TrendingUp size={18} />
          <h3>Tableau éditorial</h3>
        </div>
        {moduleArticles.map(({ label, article }, index) => (
          <Link href={storyHref(article)} key={`${article.editorialId}-module-${index}`}>
            <strong>{label}</strong>
            <span>{article.title}</span>
          </Link>
        ))}
      </section>
      <section className="ed-method-card">
        <ShieldCheck size={22} />
        <h3>IA supervisée</h3>
        <p>Les sources sont classées, les angles sensibles relus et chaque article expose son niveau de confiance.</p>
      </section>
      <section>
        <div className="ed-sidebar-title">
          <CirclePlay size={18} />
          <h3>Comprendre vite</h3>
        </div>
        {railItems.slice(3).map((item) => (
          <Link href={`/categories/${item.toLowerCase()}`} key={item}>
            <strong>{item}</strong>
            <span>Comprendre les signaux sans jargon.</span>
          </Link>
        ))}
      </section>
    </aside>
  );
}

function footerHref(label: string) {
  const normalized = label.toLowerCase();
  if (normalized === "rss" || normalized === "flux rss") return "/rss.xml";
  if (["linkedin", "x", "youtube", "instagram"].includes(normalized)) return "/contact";
  if (normalized === "confidentialite" || normalized === "confidentialité") return "/politique-confidentialite";
  if (normalized === "mentions") return "/mentions-legales";
  if (normalized === "plan du site") return "/plan-du-site";
  if (["contact", "presse", "publicite", "publicité"].includes(normalized)) return "/contact";
  if (["a propos", "à propos", "methodologie", "méthodologie", "comment fonctionne l'ia", "equipe", "équipe"].includes(normalized)) return "/a-propos";
  if (["newsletter", "videos", "vidéos", "podcasts", "api"].includes(normalized)) return normalized === "api" ? "/analytics" : "/#newsletter";
  return `/categories/${normalized}`;
}
