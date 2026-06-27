import { ArrowRight, BookOpen, Clock } from "lucide-react";
import Link from "next/link";
import { NewsCard } from "@/components/NewsCard";
import type { Article, NewsCategory } from "@/types/article";

const CATEGORY_COLORS: Record<string, string> = {
  France:        "#2563EB",
  International: "#0F172A",
  Tech:          "#7C3AED",
  IA:            "#7C3AED",
  Sport:         "#059669",
  Politique:     "#DC2626",
  Science:       "#0891B2",
  Culture:       "#BE185D",
  Économie:      "#D97706",
  Business:      "#0F172A",
  Santé:         "#0891B2",
  Monde:         "#2563EB",
};

const CATEGORY_ICONS: Record<string, string> = {
  France:        "🇫🇷",
  International: "🌐",
  Tech:          "⚡",
  IA:            "🤖",
  Sport:         "⚽",
  Politique:     "🏛️",
  Science:       "🔬",
  Culture:       "🎭",
  Économie:      "📈",
  Business:      "💼",
  Santé:         "🏥",
  Monde:         "🌍",
};

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Aujourd'hui";
  const diff = Date.now() - d.getTime();
  if (diff < 3_600_000) return `Il y a ${Math.max(1, Math.floor(diff / 60_000))} min`;
  if (diff < 86_400_000) return `Il y a ${Math.floor(diff / 3_600_000)} h`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(d);
}

function readingTime(text: string) {
  return Math.max(2, Math.ceil(text.trim().split(/\s+/).length / 200));
}

function FeaturedArticle({ article, accent }: { article: Article; accent: string }) {
  const mins = readingTime(article.description);
  return (
    <Link
      href={`/articles/${article.slug}`}
      className="group relative block overflow-hidden rounded-[18px] bg-[#0F172A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
      style={{ aspectRatio: "3/2" }}
    >
      <img
        src={article.image}
        alt={article.title}
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover opacity-75 transition-opacity duration-700 group-hover:opacity-85"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 p-6">
        <div className="mb-2 flex items-center gap-2 text-[11px] font-[500] text-white/60">
          <Clock size={10} />
          {formatDate(article.publishedAt)}
          <span>·</span>
          <BookOpen size={10} />
          {mins} min
        </div>
        <h3 className="text-[20px] font-[800] leading-[1.25] text-white transition-colors group-hover:text-[#93C5FD]">
          {article.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-[13px] leading-[1.6] text-white/70">{article.description}</p>
        <div className="mt-3 flex items-center gap-2">
          <span
            className="inline-flex h-[30px] items-center gap-1.5 rounded-full px-3 text-[11px] font-[700] text-white"
            style={{ backgroundColor: accent }}
          >
            Lire l'article
            <ArrowRight size={11} />
          </span>
          <span className="text-[11px] font-[600] text-white/50">{article.source}</span>
        </div>
      </div>
    </Link>
  );
}

export function CategorySection({ category, articles }: { category: NewsCategory; articles: Article[] }) {
  if (articles.length === 0) return null;

  const accent = CATEGORY_COLORS[category] ?? "#2563EB";
  const icon = CATEGORY_ICONS[category] ?? "📰";
  const [featured, ...rest] = articles;

  return (
    <section id={category.toLowerCase()} className="space-y-6" aria-labelledby={`section-${category}`}>
      {/* Section header */}
      <div className="flex items-center justify-between" style={{ borderBottom: `3px solid ${accent}`, paddingBottom: "14px" }}>
        <div className="flex items-center gap-2.5">
          <span className="text-[20px] leading-none">{icon}</span>
          <h2
            id={`section-${category}`}
            className="text-[22px] font-[800] tracking-[-0.02em] text-[#0F172A]"
          >
            {category}
          </h2>
        </div>
        <Link
          href={`/categories/${category.toLowerCase()}`}
          className="flex items-center gap-1 text-[12px] font-[700] transition hover:opacity-70"
          style={{ color: accent }}
        >
          Tout voir <ArrowRight size={13} />
        </Link>
      </div>

      {/* Layout: featured left + 2-col grid right */}
      {articles.length >= 2 ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          {/* Featured */}
          <FeaturedArticle article={featured} accent={accent} />

          {/* Secondary grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {rest.slice(0, 4).map((article) => (
              <NewsCard key={article.id} article={article} />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {articles.slice(0, 4).map((article) => (
            <NewsCard key={article.id} article={article} />
          ))}
        </div>
      )}
    </section>
  );
}
