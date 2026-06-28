import { getCategoryDefinition, inferEditorialMood, inferEditorialTopic } from "@/lib/editorial-taxonomy";
import type { Article, NewsCategory } from "@/types/article";

export type ArticleCoherence = {
  status: "valid" | "warning" | "blocked";
  score: number;
  checks: {
    title: boolean;
    description: boolean;
    category: boolean;
    image: boolean;
    source: boolean;
    date: boolean;
    seo: boolean;
  };
  issues: string[];
};

export type EditorialBrief = {
  topic: string;
  mood: ReturnType<typeof inferEditorialMood>;
  palette: {
    color: string;
    softColor: string;
    gradient: string;
    overlay: string;
  };
  importance: "Essentiel" | "Important" | "A suivre";
  keyPoints: string[];
  timeline: { label: string; text: string }[];
  glossary: { term: string; definition: string }[];
  audience: string[];
  validation: ArticleCoherence;
};

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function splitSentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 20);
}

function imageMatchesCategory(article: Article) {
  const def = getCategoryDefinition(article.category);
  const image = normalize(article.image);
  const text = normalize(`${article.title} ${article.description} ${article.words.join(" ")}`);
  const positiveSignal = def.keywords.some((term) => text.includes(normalize(term)));
  const blockedSignal = def.blockedImageTerms.some((term) => image.includes(normalize(term)));

  return !blockedSignal || positiveSignal;
}

export function validateArticleCoherence(article: Article): ArticleCoherence {
  const def = getCategoryDefinition(article.category);
  const text = normalize(`${article.title} ${article.description} ${article.words.join(" ")}`);
  const checks = {
    title: article.title.trim().length >= 18,
    description: article.description.trim().length >= 70,
    category: def.keywords.some((term) => text.includes(normalize(term))) || article.score >= 80,
    image: Boolean(article.image) && imageMatchesCategory(article),
    source: Boolean(article.source && article.link),
    date: !Number.isNaN(new Date(article.publishedAt).getTime()),
    seo: article.slug.length >= 12 && article.slug.length <= 90,
  };

  const issues = Object.entries(checks)
    .filter(([, passed]) => !passed)
    .map(([key]) => {
      const labels: Record<string, string> = {
        title: "Titre trop court ou non exploitable",
        description: "Resume trop faible",
        category: "Categorie insuffisamment justifiee par le sujet",
        image: "Image potentiellement incoherente avec la categorie",
        source: "Source ou lien manquant",
        date: "Date de publication invalide",
        seo: "Slug SEO non conforme",
      };
      return labels[key] ?? key;
    });

  const score = Object.values(checks).filter(Boolean).length;
  return {
    status: score < 5 ? "blocked" : score < 7 ? "warning" : "valid",
    score: Math.round((score / Object.keys(checks).length) * 100),
    checks,
    issues,
  };
}

function getImportance(article: Article, mood: ReturnType<typeof inferEditorialMood>): EditorialBrief["importance"] {
  if (mood === "urgent" || article.score >= 120) return "Essentiel";
  if (article.score >= 90 || mood === "analysis" || mood === "market") return "Important";
  return "A suivre";
}

function getAudience(category: NewsCategory, topic: string) {
  if (topic === "Business") return ["dirigeants", "investisseurs", "decideurs publics"];
  if (topic === "Immobilier") return ["acheteurs", "proprietaires", "collectivites"];
  if (topic === "Sante") return ["patients", "professionnels de sante", "familles"];
  if (topic === "Crypto") return ["investisseurs", "entrepreneurs tech", "regulateurs"];
  const map: Record<NewsCategory, string[]> = {
    France: ["citoyens", "collectivites", "entreprises"],
    International: ["lecteurs geopolitique", "entreprises exposees", "decideurs publics"],
    Business: ["dirigeants", "investisseurs", "salaries"],
    Tech: ["entrepreneurs", "DSI", "createurs"],
    Crypto: ["investisseurs", "entrepreneurs tech", "regulateurs"],
    Sport: ["supporters", "clubs", "diffuseurs"],
    Politique: ["citoyens", "elus", "administrations"],
    Science: ["chercheurs", "professionnels", "grand public"],
    Santé: ["patients", "professionnels de sante", "familles"],
    Immobilier: ["acheteurs", "proprietaires", "collectivites"],
    Culture: ["public culturel", "createurs", "plateformes"],
  };
  return map[category];
}

function buildGlossary(article: Article, topic: string) {
  const text = normalize(`${article.title} ${article.description}`);
  const entries: { term: string; definition: string }[] = [];
  if (text.includes("ia") || text.includes("intelligence artificielle")) {
    entries.push({ term: "IA", definition: "Ensemble de systemes capables d'automatiser des taches d'analyse, de generation ou d'aide a la decision." });
  }
  if (text.includes("inflation")) {
    entries.push({ term: "Inflation", definition: "Hausse generale des prix qui reduit le pouvoir d'achat si les revenus ne suivent pas." });
  }
  if (text.includes("direct") || text.includes("live")) {
    entries.push({ term: "Direct", definition: "Format mis a jour au fil des informations confirmees." });
  }
  if (topic !== "Actualite") {
    entries.push({ term: topic, definition: `Angle editorial dominant detecte pour relier l'article a son univers de lecture.` });
  }
  return entries.slice(0, 3);
}

export function buildEditorialBrief(article: Article): EditorialBrief {
  const category = article.category;
  const def = getCategoryDefinition(category);
  const topic = inferEditorialTopic(article.title, article.description, article.words);
  const mood = inferEditorialMood(article.title, article.description);
  const validation = validateArticleCoherence(article);
  const sentences = splitSentences(article.description);

  return {
    topic,
    mood,
    palette: {
      color: def.color,
      softColor: def.softColor,
      gradient: def.gradient,
      overlay: def.overlay,
    },
    importance: getImportance(article, mood),
    keyPoints: [
      sentences[0] ?? article.description,
      `Le sujet est classe en ${def.label}, avec un angle ${topic.toLowerCase()}.`,
      validation.status === "valid"
        ? "Les metadonnees principales sont coherentes avant publication."
        : "La redaction signale des points de coherence a surveiller.",
    ],
    timeline: [
      { label: "Publication", text: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(article.publishedAt)) },
      { label: "Verification", text: validation.status === "blocked" ? "Publication a revoir" : "Controle editorial automatique effectue" },
      { label: "Suivi", text: mood === "urgent" ? "Mise a jour prioritaire si de nouveaux faits sont confirmes" : "Actualisation prevue selon l'evolution du sujet" },
    ],
    glossary: buildGlossary(article, topic),
    audience: getAudience(category, topic),
    validation,
  };
}
