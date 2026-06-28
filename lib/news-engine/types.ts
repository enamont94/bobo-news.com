export type RssSource = {
  id: string;
  name: string;
  url: string;
  reliability: "high" | "medium";
};

export type SourceSummary = {
  sourceId: string;
  sourceName: string;
  title: string;
  summary: string;
  url: string;
  publishedAt?: string;
  image?: string;
};

export type NewsTopic = {
  id: string;
  title: string;
  keywords: string[];
  sources: SourceSummary[];
  image?: string;
};

export type ArticleSource = {
  title: string;
  url: string;
  publisher: string;
  publishedAt: string;
};

export type GeneratedArticle = {
  topicId: string;
  status: "generated";
  model: string;
  fallbackUsed: boolean;
  category: string;
  format: "flash" | "brief" | "article" | "analysis" | "live";
  title: string;
  subtitle: string;
  slug: string;
  excerpt: string;
  summary: string;
  content: string;
  seo: {
    metaTitle: string;
    metaDescription: string;
    keywords: string[];
  };
  tags: string[];
  readingTime: number;
  imagePrompt: string;
  imageUrl?: string;
  confidence: number;
  sources: ArticleSource[];
};

export type GenerationFailure = {
  topicId?: string;
  status: "skipped" | "failed";
  reason: string;
};
