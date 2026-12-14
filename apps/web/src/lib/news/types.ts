import type { CategoryId } from "@bobo/categories";

/** « À la une » + catégories du registre officiel. */
export type NewsCategorySlug = "a-la-une" | CategoryId;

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
  mode?: "serper" | "local";
};

export type NewsQuery = {
  category: NewsCategorySlug;
  query: string;
  excludeTerms: string[];
  dateRestrict?: string;
};
