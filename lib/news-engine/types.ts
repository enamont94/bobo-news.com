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

export type GeneratedArticle = {
  topicId: string;
  status: "generated";
  model: string;
  fallbackUsed: boolean;
  article: {
    title: string;
    slug: string;
    metaDescription: string;
    category: string;
    excerpt: string;
    author: string;
    readTimeMinutes: number;
    h1: string;
    sections: Array<{
      h2: string;
      paragraphs: string[];
    }>;
    conclusion: string;
    faq: Array<{
      question: string;
      answer: string;
    }>;
    tags: string[];
  };
  seo: {
    title: string;
    canonicalSlug: string;
    openGraphTitle: string;
    openGraphDescription: string;
    twitterTitle: string;
    twitterDescription: string;
    schemaType: "NewsArticle";
  };
  social: {
    x: string;
    linkedin: string;
    facebook: string;
    instagram: string;
    threads: string;
    telegram: string;
  };
  image: {
    selectedUrl: string;
    source: "rss" | "unsplash" | "pexels";
    prompt: string;
    aiGenerationOptionalPaidFeature: true;
  };
  sources: SourceSummary[];
};

export type GenerationFailure = {
  topicId?: string;
  status: "skipped" | "failed";
  reason: string;
};
