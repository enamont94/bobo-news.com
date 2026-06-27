export type NewsCategory =
  | "France"
  | "International"
  | "Tech"
  | "Sport"
  | "Politique"
  | "Science"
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
