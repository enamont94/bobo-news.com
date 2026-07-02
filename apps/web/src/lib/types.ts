export type CategorySlug =
  | "france"
  | "international"
  | "tech"
  | "sport"
  | "politique"
  | "science"
  | "culture";

export type ArticleStatus = "draft" | "scheduled" | "published" | "archived";

export type EditorialBadge =
  | "Nouveau"
  | "Mis à jour"
  | "En direct"
  | "Analyse"
  | "Flash"
  | "Exclusif"
  | "Vidéo";

export type ArticleContent = {
  context: string[];
  facts: string[];
  takeaway: string[];
};

export type Article = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  chapo: string;
  content: ArticleContent;
  category: CategorySlug;
  status: ArticleStatus;
  score?: number;
  sourceName?: string;
  sourceUrl?: string;
  sourceDisplay?: "hidden" | "discreet";
  imageUrl?: string;
  imageAlt: string;
  publishedAt: string;
  updatedAt?: string;
  readingTime: number;
  badge?: EditorialBadge;
  tags?: string[];
  relatedArticles?: string[];
  seoTitle?: string;
  seoDescription?: string;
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
  | "homepage_top"
  | "homepage_middle"
  | "homepage_sidebar"
  | "category_sidebar"
  | "article_top"
  | "article_middle"
  | "article_bottom";

export type AdSlotFormat = "banner" | "rectangle" | "sidebar" | "inline";

export type AdSlotConfig = {
  slot: AdSlotName;
  format: AdSlotFormat;
  label: string;
  active: boolean;
  imageUrl?: string;
  linkUrl?: string;
};

export type RawRssItem = {
  sourceTitle: string;
  link: string;
  sourceName: string;
  publishedAt: string;
  description: string;
  imageUrl?: string;
  estimatedCategory?: CategorySlug;
};
