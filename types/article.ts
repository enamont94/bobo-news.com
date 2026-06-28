export type NewsCategory =
  | "France"
  | "International"
  | "Business"
  | "Tech"
  | "Crypto"
  | "Sport"
  | "Politique"
  | "Science"
  | "Santé"
  | "Immobilier"
  | "Culture";

export type Article = {
  id: string;
  slug: string;
  title: string;
  link: string;
  source: string;
  publishedAt: string;
  description: string;
  image: string;
  category: NewsCategory;
  author?: string;
  score: number;
  words: string[];
  editorialTopic?: string;
  editorialMood?: "urgent" | "analysis" | "market" | "neutral" | "human";
  coherenceScore?: number;
  coherenceStatus?: "valid" | "warning" | "blocked";
};

export type NewsDigest = {
  hero: Article | null;
  articles: Article[];
  latest: Article[];
  breaking: Article[];
  sections: { category: NewsCategory; articles: Article[] }[];
  topSources: { source: string; count: number }[];
  trendingTopics: { label: string; count: number }[];
  generatedAt: string;
  fromCache: boolean;
};
