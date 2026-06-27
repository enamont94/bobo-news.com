import type { RssSource } from "./types";

export const OPENROUTER_MODELS = [
  "openrouter/free",
  "deepseek/deepseek-chat-v3-0324:free",
  "qwen/qwen3-235b-a22b:free",
  "meta-llama/llama-3.3-70b-instruct:free",
] as const;

export const DEFAULT_RSS_SOURCES: RssSource[] = [
  {
    id: "france24",
    name: "France 24",
    url: "https://www.france24.com/fr/rss",
    reliability: "high",
  },
  {
    id: "lemonde",
    name: "Le Monde",
    url: "https://www.lemonde.fr/rss/une.xml",
    reliability: "high",
  },
  {
    id: "lesechos",
    name: "Les Echos",
    url: "https://services.lesechos.fr/rss/les-echos-une.xml",
    reliability: "high",
  },
  {
    id: "numerama",
    name: "Numerama",
    url: "https://www.numerama.com/feed/",
    reliability: "medium",
  },
  {
    id: "theverge",
    name: "The Verge",
    url: "https://www.theverge.com/rss/index.xml",
    reliability: "medium",
  },
];

export const MIN_RELIABLE_SOURCES_PER_TOPIC = 2;
