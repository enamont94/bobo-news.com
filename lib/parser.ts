import { cleanArticleText, createCleanExcerpt, decodeHtmlEntities, stripHtml } from "@/lib/text";
import type { Article, NewsCategory } from "@/types/article";

const categories: { category: NewsCategory; keywords: string[] }[] = [
  { category: "Tech", keywords: ["tech", "ia", "intelligence artificielle", "openai", "chatgpt", "mistral", "anthropic", "nvidia", "apple", "google", "microsoft", "tesla", "startup", "cyber", "numérique", "logiciel"] },
  { category: "Sport", keywords: ["sport", "football", "rugby", "tennis", "ligue", "psg", "match", "jo", "athlète", "champion"] },
  { category: "Politique", keywords: ["politique", "gouvernement", "assemblée", "sénat", "macron", "élection", "ministre", "parti", "élysée"] },
  { category: "Science", keywords: ["science", "recherche", "espace", "climat", "énergie", "découverte", "santé", "hôpital", "médecin", "vaccin", "maladie", "covid", "médical"] },
  { category: "Culture", keywords: ["culture", "cinéma", "musique", "festival", "livre", "série", "art", "théâtre"] },
  { category: "International", keywords: ["international", "monde", "ukraine", "gaza", "israël", "usa", "chine", "russie", "otan", "onu", "europe", "afrique", "asie", "amérique", "proche-orient"] },
  { category: "France", keywords: ["france", "paris", "lyon", "marseille", "région", "département", "économie", "inflation", "banque", "bourse", "marché", "budget", "impôt", "croissance", "entreprise", "finance", "résultats", "industrie"] },
];

const knownSources = new Set(["Le Monde", "Le Figaro", "Les Échos", "Franceinfo", "AFP", "Reuters", "BFMTV", "Libération"]);

const fallbackImages: Record<NewsCategory, string> = {
  France:        "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80",
  International: "https://images.unsplash.com/photo-1521295121783-8a321d551ad2?auto=format&fit=crop&w=1200&q=80",
  Politique:     "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1200&q=80",
  Tech:          "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
  Science:       "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80",
  Sport:         "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80",
  Culture:       "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80",
};

function pickTag(xml: string, tag: string) {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeHtmlEntities(match[1]) : "";
}

function parseItems(xml: string) {
  return [...xml.matchAll(/<item[\s\S]*?<\/item>/gi)].map((match) => match[0]);
}

/**
 * Google News RSS descriptions contain source aggregation lines like:
 *   "L'Équipe Championnats de France: Marchand frappe fort\nLe Monde - Titre"
 * Strip everything after the first sentence or after a newline followed by a source.
 */
function cleanGoogleNewsDescription(raw: string): string {
  // Strip HTML then split on newlines
  const plain = stripHtml(raw).trim();
  // Lines after the first often look like "Source - Title" or "Source: Title"
  // Keep only the first line if subsequent ones match that source-title pattern
  const lines = plain.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length <= 1) return plain;

  const sourceLinePattern = /^[A-ZÀ-Ü][^.!?]{0,60}[:–-]\s+.{5,}/;
  const firstLine = lines[0];
  const restAreSourceLines = lines.slice(1).every((l) => sourceLinePattern.test(l));
  return restAreSourceLines ? firstLine : lines.slice(0, 2).join(" ");
}

function getImage(item: string, description: string) {
  return (
    item.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i)?.[1] ??
    item.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]+type=["']image\//i)?.[1] ??
    description.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] ??
    ""
  );
}

export function slugify(title: string) {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

function wordsFrom(text: string) {
  return cleanArticleText(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .match(/[a-z0-9]{3,}/g) ?? [];
}

function similarity(a: string, b: string) {
  const left = new Set(wordsFrom(a));
  const right = new Set(wordsFrom(b));
  if (left.size === 0 || right.size === 0) return 0;
  const intersection = [...left].filter((word) => right.has(word)).length;
  return intersection / Math.max(left.size, right.size);
}

function categoryFor(title: string, description: string): NewsCategory {
  const text = `${title} ${description}`.toLowerCase();
  return categories.find(({ keywords }) => keywords.some((keyword) => text.includes(keyword)))?.category ?? "France";
}

function scoreArticle(article: Omit<Article, "score">) {
  const ageHours = Math.max(0, (Date.now() - new Date(article.publishedAt).getTime()) / 36e5);
  const freshness = Math.max(0, 80 - ageHours * 3);
  const descriptionScore = Math.min(30, article.description.length / 6);
  const sourceScore = knownSources.has(article.source) ? 25 : 10;
  const wordScore = Math.min(25, article.words.length * 1.5);
  return Math.round(freshness + descriptionScore + sourceScore + wordScore);
}

export function extractSource(title: string) {
  const parts = title.split(/\s+-\s+/);
  return parts.length > 1 ? cleanArticleText(parts.at(-1)) : "Google News";
}

export function extractTitle(title: string) {
  return cleanArticleText(title.replace(/\s+-\s+[^-]+$/g, "")) || cleanArticleText(title);
}

export function parseGoogleNewsRss(xml: string): Article[] {
  const seenLinks = new Set<string>();
  const seenTitles: string[] = [];

  return parseItems(xml)
    .map((item, index): Article | null => {
      const rawTitle = cleanArticleText(pickTag(item, "title"));
      const title = extractTitle(rawTitle);
      const source = extractSource(rawTitle);
      const link = cleanArticleText(pickTag(item, "link"));
      const rawDescription = pickTag(item, "description");
      const description = createCleanExcerpt(
        title,
        cleanGoogleNewsDescription(rawDescription),
        "La rédaction suit cette information via Google News France, en croisant les sources disponibles avant publication.",
      );
      const publishedAt = cleanArticleText(pickTag(item, "pubDate")) || new Date().toISOString();
      const category = categoryFor(title, description);
      const image = cleanArticleText(getImage(item, rawDescription)) || fallbackImages[category];
      const words = wordsFrom(`${title} ${description}`);
      const slug = slugify(title) || `article-${index}`;
      const baseArticle = {
        id: `${index}-${link || title}`,
        slug,
        title,
        link,
        source,
        publishedAt,
        description,
        image,
        category,
        author: source !== "Google News" ? source : undefined,
        words,
      };

      return { ...baseArticle, score: scoreArticle(baseArticle) };
    })
    .filter((article): article is Article => {
      if (!article?.title || !article.link) return false;
      if (seenLinks.has(article.link)) return false;
      if (seenTitles.some((title) => similarity(title, article.title) > 0.9)) return false;
      seenLinks.add(article.link);
      seenTitles.push(article.title);
      return true;
    })
    .sort((a, b) => b.score - a.score);
}

export function extractTrendingTopics(articles: Article[]) {
  const stopWords = new Set(["avec", "dans", "pour", "plus", "sur", "aux", "des", "les", "une", "son", "ses", "est", "par", "qui", "que"]);
  const counts = new Map<string, number>();

  articles.flatMap((article) => article.words).forEach((word) => {
    if (stopWords.has(word)) return;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  });

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([label, count]) => ({ label: `#${label.charAt(0).toUpperCase()}${label.slice(1)}`, count }));
}

export function buildCategorySections(articles: Article[]) {
  return categories.map(({ category }) => ({
    category,
    articles: articles.filter((article) => article.category === category).slice(0, 6),
  }));
}
