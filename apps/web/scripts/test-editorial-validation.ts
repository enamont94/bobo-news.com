import { validateArticleForPublication } from "../src/lib/article-validation";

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

console.log("Editorial validation tests passed.");
