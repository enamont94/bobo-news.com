import {
  Activity,
  Banknote,
  Building2,
  Cpu,
  Dumbbell,
  Film,
  FlaskConical,
  Globe2,
  Home,
  Landmark,
  type LucideIcon,
} from "lucide-react";
import type { NewsCategory } from "@/types/article";

export type EditorialMood = "urgent" | "analysis" | "market" | "neutral" | "human";

export type CategoryDefinition = {
  name: NewsCategory;
  slug: string;
  label: string;
  description: string;
  color: string;
  softColor: string;
  gradient: string;
  overlay: string;
  imageQueries: string[];
  keywords: string[];
  blockedImageTerms: string[];
  icon: LucideIcon;
};

export const CATEGORY_DEFINITIONS: Record<NewsCategory, CategoryDefinition> = {
  France: {
    name: "France",
    slug: "france",
    label: "France",
    description: "Societe francaise, economie nationale, vie quotidienne, justice et territoires.",
    color: "#2563EB",
    softColor: "#EFF6FF",
    gradient: "linear-gradient(135deg,#1e3a8a 0%,#2563eb 100%)",
    overlay: "linear-gradient(135deg,rgba(30,58,138,.88),rgba(37,99,235,.62))",
    imageQueries: ["paris city", "french city", "french society", "urban france", "french institutions"],
    keywords: ["france", "paris", "lyon", "marseille", "sncf", "logement", "immobilier", "justice", "societe", "economie"],
    blockedImageTerms: ["stadium", "football", "robot", "bitcoin", "laboratory"],
    icon: Landmark,
  },
  International: {
    name: "International",
    slug: "international",
    label: "International",
    description: "Geopolitique, diplomatie, conflits, dirigeants et grands rapports de force mondiaux.",
    color: "#0F172A",
    softColor: "#F1F5F9",
    gradient: "linear-gradient(135deg,#0f172a 0%,#334155 100%)",
    overlay: "linear-gradient(135deg,rgba(15,23,42,.9),rgba(51,65,85,.62))",
    imageQueries: ["world map diplomacy", "geopolitics", "international summit", "global city", "flags"],
    keywords: ["ukraine", "russie", "gaza", "israel", "iran", "chine", "etats-unis", "otan", "onu", "diplomatie"],
    blockedImageTerms: ["football", "stadium", "gpu", "doctor", "real estate"],
    icon: Globe2,
  },
  Business: {
    name: "Business",
    slug: "business",
    label: "Business",
    description: "Entreprises, marches, dirigeants, bourse, strategie et economie mondiale.",
    color: "#1D4ED8",
    softColor: "#EFF6FF",
    gradient: "linear-gradient(135deg,#111827 0%,#1d4ed8 100%)",
    overlay: "linear-gradient(135deg,rgba(17,24,39,.88),rgba(29,78,216,.58))",
    imageQueries: ["stock exchange", "business district", "corporate boardroom", "market chart", "skyscrapers"],
    keywords: ["business", "bourse", "marche", "cac 40", "banque", "finance", "entreprise", "dirigeant", "resultats", "croissance"],
    blockedImageTerms: ["stadium", "football", "hospital", "robot", "museum"],
    icon: Banknote,
  },
  Tech: {
    name: "Tech",
    slug: "tech",
    label: "Tech & IA",
    description: "Intelligence artificielle, plateformes, startups, cybersécurité, crypto et innovation.",
    color: "#7C3AED",
    softColor: "#F5F3FF",
    gradient: "linear-gradient(135deg,#312e81 0%,#0891b2 100%)",
    overlay: "linear-gradient(135deg,rgba(49,46,129,.88),rgba(8,145,178,.58))",
    imageQueries: ["artificial intelligence server", "datacenter", "gpu chip", "developer code", "robotics lab"],
    keywords: ["ia", "intelligence artificielle", "openai", "nvidia", "startup", "cyber", "bitcoin", "blockchain", "robot", "logiciel"],
    blockedImageTerms: ["football", "stadium", "hospital", "parliament", "museum"],
    icon: Cpu,
  },
  Crypto: {
    name: "Crypto",
    slug: "crypto",
    label: "Crypto",
    description: "Bitcoin, blockchain, actifs numeriques, plateformes, regulation et finance decentralisee.",
    color: "#D97706",
    softColor: "#FFFBEB",
    gradient: "linear-gradient(135deg,#78350f 0%,#d97706 100%)",
    overlay: "linear-gradient(135deg,rgba(120,53,15,.88),rgba(217,119,6,.58))",
    imageQueries: ["bitcoin blockchain", "crypto trading", "digital finance", "blockchain network", "crypto exchange"],
    keywords: ["bitcoin", "crypto", "cryptomonnaie", "blockchain", "ethereum", "nft", "actifs numeriques", "token"],
    blockedImageTerms: ["stadium", "hospital", "parliament", "museum", "real estate"],
    icon: Banknote,
  },
  Sport: {
    name: "Sport",
    slug: "sport",
    label: "Sport",
    description: "Competitions, performances, clubs, athletes, resultats et grands evenements sportifs.",
    color: "#059669",
    softColor: "#ECFDF5",
    gradient: "linear-gradient(135deg,#064e3b 0%,#059669 100%)",
    overlay: "linear-gradient(135deg,rgba(6,78,59,.9),rgba(5,150,105,.58))",
    imageQueries: ["stadium sport", "football pitch", "athlete competition", "tennis court", "sports crowd"],
    keywords: ["football", "rugby", "tennis", "match", "victoire", "psg", "mbappe", "jo", "athlete", "competition"],
    blockedImageTerms: ["robot", "server", "stock market", "hospital", "parliament"],
    icon: Dumbbell,
  },
  Politique: {
    name: "Politique",
    slug: "politique",
    label: "Politique",
    description: "Institutions, gouvernement, elections, reformes et vie parlementaire.",
    color: "#DC2626",
    softColor: "#FEF2F2",
    gradient: "linear-gradient(135deg,#7f1d1d 0%,#dc2626 100%)",
    overlay: "linear-gradient(135deg,rgba(127,29,29,.9),rgba(220,38,38,.58))",
    imageQueries: ["parliament", "government building", "election ballot", "press conference politics", "assembly"],
    keywords: ["macron", "gouvernement", "ministre", "assemblee", "senat", "election", "loi", "reforme", "elysee", "politique"],
    blockedImageTerms: ["stadium", "robot", "bitcoin", "laboratory", "cinema"],
    icon: Landmark,
  },
  Science: {
    name: "Science",
    slug: "science",
    label: "Sciences",
    description: "Recherche, sante, climat, espace, medecine et decouvertes scientifiques.",
    color: "#0891B2",
    softColor: "#F0F9FF",
    gradient: "linear-gradient(135deg,#0c4a6e 0%,#0891b2 100%)",
    overlay: "linear-gradient(135deg,rgba(12,74,110,.88),rgba(8,145,178,.58))",
    imageQueries: ["science laboratory", "medical research", "microscope", "dna", "space observatory"],
    keywords: ["science", "sante", "medecine", "hopital", "vaccin", "climat", "nasa", "adn", "recherche", "laboratoire"],
    blockedImageTerms: ["football", "stadium", "stock market", "bitcoin", "parliament"],
    icon: FlaskConical,
  },
  Santé: {
    name: "Santé",
    slug: "sante",
    label: "Santé",
    description: "Medecine, hopital, recherche medicale, prevention, traitements et politiques de sante.",
    color: "#0D9488",
    softColor: "#F0FDFA",
    gradient: "linear-gradient(135deg,#134e4a 0%,#0d9488 100%)",
    overlay: "linear-gradient(135deg,rgba(19,78,74,.88),rgba(13,148,136,.58))",
    imageQueries: ["medical research", "hospital scanner", "doctor laboratory", "mri scan", "healthcare"],
    keywords: ["sante", "medecine", "hopital", "medecin", "irm", "scanner", "cancer", "vaccin", "maladie", "patient"],
    blockedImageTerms: ["stadium", "football", "bitcoin", "stock market", "parliament"],
    icon: Activity,
  },
  Immobilier: {
    name: "Immobilier",
    slug: "immobilier",
    label: "Immobilier",
    description: "Logement, prix, architecture, villes, construction, habitat et marche residentiel.",
    color: "#B45309",
    softColor: "#FFF7ED",
    gradient: "linear-gradient(135deg,#7c2d12 0%,#b45309 100%)",
    overlay: "linear-gradient(135deg,rgba(124,45,18,.88),rgba(180,83,9,.58))",
    imageQueries: ["real estate building", "modern apartment", "architecture housing", "city homes", "property market"],
    keywords: ["immobilier", "logement", "maison", "appartement", "loyer", "architecture", "construction", "proprietaire"],
    blockedImageTerms: ["stadium", "robot", "bitcoin", "hospital", "parliament"],
    icon: Home,
  },
  Culture: {
    name: "Culture",
    slug: "culture",
    label: "Culture",
    description: "Cinema, musique, litterature, art, plateformes, patrimoine et creation.",
    color: "#BE185D",
    softColor: "#FDF2F8",
    gradient: "linear-gradient(135deg,#831843 0%,#be185d 100%)",
    overlay: "linear-gradient(135deg,rgba(131,24,67,.88),rgba(190,24,93,.58))",
    imageQueries: ["cinema theater", "museum exhibition", "concert stage", "bookstore", "art gallery"],
    keywords: ["cinema", "film", "musique", "concert", "roman", "netflix", "musee", "art", "festival", "culture"],
    blockedImageTerms: ["robot", "server", "football", "hospital", "stock market"],
    icon: Film,
  },
};

const ALIAS_KEYWORDS = {
  Business: ["business", "bourse", "marche", "cac 40", "banque", "finance", "startup", "entreprise", "dirigeant"],
  Immobilier: ["immobilier", "logement", "maison", "loyer", "ville moyenne", "architecture"],
  Sante: ["sante", "hopital", "medecin", "irm", "scanner", "cancer", "vaccin", "maladie"],
  Crypto: ["bitcoin", "crypto", "cryptomonnaie", "blockchain", "ethereum", "nft"],
} as const;

export function getCategoryDefinition(category: string): CategoryDefinition {
  const key = category as NewsCategory;
  return CATEGORY_DEFINITIONS[key] ?? CATEGORY_DEFINITIONS.France;
}

export function getAllCategories() {
  return Object.values(CATEGORY_DEFINITIONS);
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function inferEditorialTopic(title: string, description = "", tags: string[] = []) {
  const text = normalize([title, description, ...tags].join(" "));
  if (ALIAS_KEYWORDS.Business.some((term) => text.includes(normalize(term)))) return "Business";
  if (ALIAS_KEYWORDS.Immobilier.some((term) => text.includes(normalize(term)))) return "Immobilier";
  if (ALIAS_KEYWORDS.Sante.some((term) => text.includes(normalize(term)))) return "Sante";
  if (ALIAS_KEYWORDS.Crypto.some((term) => text.includes(normalize(term)))) return "Crypto";
  return "Actualite";
}

export function inferEditorialMood(title: string, description = ""): EditorialMood {
  const text = normalize(`${title} ${description}`);
  if (/(direct|urgent|alerte|crash|attaque|mort|guerre|incendie|explosion|seisme)/.test(text)) return "urgent";
  if (/(analyse|pourquoi|enjeu|strategie|decryptage|rapport)/.test(text)) return "analysis";
  if (/(bourse|marche|inflation|prix|euro|dollar|croissance|resultats)/.test(text)) return "market";
  if (/(temoignage|famille|patients|habitants|victimes|eleves)/.test(text)) return "human";
  return "neutral";
}

export function buildImageQuery(category: NewsCategory, title: string, description = "") {
  const def = CATEGORY_DEFINITIONS[category];
  const topic = inferEditorialTopic(title, description);
  const base = topic !== "Actualite" ? topic : def.imageQueries[0];
  return encodeURIComponent(`${base} ${def.imageQueries.slice(0, 2).join(" ")}`.split(/\s+/).slice(0, 10).join(" "));
}

export function getEditorialIconForTopic(topic: string) {
  if (topic === "Business" || topic === "Crypto") return Banknote;
  if (topic === "Immobilier") return Home;
  if (topic === "Sante") return Activity;
  if (topic === "Actualite") return Building2;
  return Building2;
}
