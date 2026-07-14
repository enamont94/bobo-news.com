export type NewsCategorySlug =
  | "a-la-une"
  | "france"
  | "international"
  | "politique"
  | "economie"
  | "technologie"
  | "sport"
  | "culture"
  | "sante";

export type NewsArticle = {
  id: string;
  title: string;
  description: string;
  url: string;
  imageUrl: string | null;
  imageAlt: string;
  sourceName: string;
  publishedAt: string | null;
  category: NewsCategorySlug;
  categoryLabel: string;
  language: string;
};

export type NewsResult = {
  articles: NewsArticle[];
  nextCursor: number | null;
  totalEstimate: number;
};

export type NewsQuery = {
  category: NewsCategorySlug;
  query: string;
  excludeTerms: string[];
  dateRestrict?: string;
};