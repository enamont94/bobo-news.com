import { validateArticleForPublication } from "../src/lib/article-validation";
import { getArticleImage } from "../src/lib/article-image";
import { generatedSrcSet, isGeneratedImageUrl } from "../src/lib/generated-image";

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

// Sans image propre à l'article : aucun visuel, jamais une image de la rubrique.
const base = { id: "a", slug: "a", title: "Des maires refusent une prime", category: "politique" as const, tags: [] };
for (const imageUrl of [undefined, "", "data:image/png;base64,AAAA", "https://www.lemonde.fr/x.jpg"]) {
  if (getArticleImage({ ...base, imageUrl, imageKind: "specific" }) !== null) throw new Error(`Image de remplacement inattendue pour ${imageUrl}`);
}
if (getArticleImage({ ...base, imageUrl: "/media/x.webp", imageKind: "fallback" }) !== null) throw new Error("Une image de rubrique est encore affichée.");

const generated = "https://media.example/media/articles/1/gen-0123456789abcdef/article.webp";
const resolved = getArticleImage({ ...base, imageUrl: generated, imageKind: "generated" });
if (resolved?.src !== generated || resolved.imageCredit !== "Illustration générée par intelligence artificielle — Bobo News") throw new Error("La mention IA manque.");
if (!isGeneratedImageUrl(generated) || !generatedSrcSet(generated)?.includes("gen-0123456789abcdef/thumb-480.webp 480w")) throw new Error("Miniatures mal déduites.");
if (generatedSrcSet("https://media.example/media/articles/1/a.webp") !== undefined) throw new Error("Miniatures inventées pour une photo.");

console.log("Editorial validation tests passed.");
