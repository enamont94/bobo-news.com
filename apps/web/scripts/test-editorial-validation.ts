import { validateArticleForPublication } from "../src/lib/article-validation";
import { getUniqueArticleImages } from "../src/lib/article-image";
import type { Article } from "../src/lib/types";

const longParagraph = "Bobo News documente les faits, leur contexte et les conséquences pour les citoyens. ".repeat(70);

const valid = validateArticleForPublication({
  title: "Le conseil municipal présente son budget",
  slug: "conseil-municipal-budget",
  excerpt: "Les élus présentent les principaux arbitrages du budget municipal.",
  category: "france",
  content: `# Le conseil municipal présente son budget\n\n## Les faits\n\n${longParagraph}\n\n### Les chiffres\n\n${longParagraph}`,
  imageUrl: "/media/photos/politics/parliament-hemicycle.webp",
  imageAlt: "Élus réunis dans un hémicycle parlementaire",
  imageKind: "specific",
  imageCredit: "Bobo News",
  publishedAt: "2026-07-31T08:00:00.000Z",
});

if (!valid.ok || valid.normalizedMarkdown.includes("# Le conseil municipal présente son budget")) {
  throw new Error("La validation d’un article conforme a échoué.");
}

const unsafe = validateArticleForPublication({
  title: "Article de test",
  slug: "article-de-test",
  excerpt: "Résumé de test.",
  category: "france",
  content: `${longParagraph}\n\n[Voir](javascript:alert(1))\n\nLorem ipsum`,
  imageUrl: "/media/photos/politics/parliament-hemicycle.webp",
  imageAlt: "Hémicycle parlementaire",
  imageKind: "specific",
  publishedAt: "2026-07-31T08:00:00.000Z",
});

if (unsafe.ok || !unsafe.issues.some((issue) => issue.code === "unsafe_link") || !unsafe.issues.some((issue) => issue.code === "fake_content")) {
  throw new Error("Les contenus dangereux ou factices ne sont pas bloqués.");
}

const duplicateArticles = ["a", "b", "c", "d", "e"].map((id): Article => ({
  id,
  title: `Article ${id}`,
  slug: `article-${id}`,
  excerpt: "Résumé.",
  content: longParagraph,
  category: "france",
  imageUrl: "/media/photos/france/paris-skyline.webp",
  imageAlt: "Vue urbaine en France",
  imageKind: "specific",
  readingTime: 2,
  status: "published",
}));
const uniqueArticles = getUniqueArticleImages(duplicateArticles);
// Une même image ne s'affiche jamais deux fois ; au-delà des illustrations
// disponibles, l'article reçoit le visuel neutre (sans image).
const shownImages = uniqueArticles.map((article) => article.imageUrl).filter(Boolean);
if (new Set(shownImages).size !== shownImages.length || shownImages.length < 2) {
  throw new Error("Deux articles conservent la même image après déduplication.");
}
console.log("Unique article images:", uniqueArticles.map((article) => `${article.id}=${article.imageUrl}`).join(" | "));

console.log("Editorial validation tests passed.");
