export type CategorySlug =
  | "france"
  | "international"
  | "tech"
  | "sport"
  | "politique"
  | "science"
  | "culture";

export type ArticleStatus = "draft" | "scheduled" | "published" | "archived";

export type Article = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string[];
  category: CategorySlug;
  status: ArticleStatus;
  score: number;
  sourceName: string;
  sourceUrl?: string;
  imageAlt: string;
  publishedAt: string;
  readingTime: number;
  isVideo?: boolean;
};

export type Category = {
  slug: CategorySlug;
  label: string;
  description: string;
};

export type Dossier = {
  id: string;
  title: string;
  description: string;
  category: CategorySlug;
};

export type Video = {
  id: string;
  title: string;
  duration: string;
  category: CategorySlug;
  publishedAt: string;
};

export type AdSlotName =
  | "homepage"
  | "category"
  | "article_top"
  | "article_middle"
  | "sidebar"
  | "footer";
