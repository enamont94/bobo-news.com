import type { CategoryId } from "@bobo/categories";

/** Slug de catégorie : identifiant du registre officiel (@bobo/categories). */
export type CategorySlug = CategoryId;

export type ArticleStatus = "draft" | "published" | "scheduled" | "archived";

export type ArticleImageKind =
  | "specific"
  | "source"
  | "stock"
  | "generated"
  | "fallback"
  | "opengraph"
  | "wikimedia"
  | "pexels"
  | "unsplash"
  | "serper"
  | "openverse"
  | "editorial"
  | "google-playwright"
  | "google-cse"
  | "search";

export type EditorialBadge =
  | "Nouveau"
  | "Mis à jour"
  | "En direct"
  | "Analyse"
  | "Flash"
  | "Vidéo";

export type ArticleSource = {
  title?: string;
  url?: string;
  sourceName?: string;
  publishedAt?: string;
};

export type ArticleSections = {
  context?: string;
  facts?: string[];
  perspective?: string;
  takeaway?: string[];
};

export type Article = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  chapo?: string;
  content: string;
  contentLength?: number;
  editorialDepthScore?: number;
  sections?: ArticleSections;
  category: CategorySlug;
  thumbnail?: string;
  image?: string;
  ogImage?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
  imageSource?: string;
  imageKind?: ArticleImageKind;
  eventStatus?: "upcoming" | "live" | "finished" | "analysis" | "evergreen";
  freshnessScore?: number;
  isStale?: boolean;
  sourceName?: string;
  sourceUrl?: string;
  sourceDisplay?: "hidden" | "discreet";
  sources?: ArticleSource[];
  publishedAt?: string;
  scheduledAt?: string;
  updatedAt?: string;
  readingTime: number;
  score?: number;
  status: ArticleStatus;
  sourceTable?: "articles" | "article_drafts";
  publicationBlockedReason?: string;
  /** Sujet sensible : validation d'une personne attendue ou déjà donnée. */
  sensitiveApproval?: "required" | "approved";
  forcedPublication?: boolean;
  forcedPublicationReason?: string;
  generationModel?: string;
  generationAttempts?: number;
  failureReason?: string;
  lastGenerationError?: string;
  badge?: EditorialBadge;
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
  /** Image de partage choisie dans l'administration (sinon carte générée). */
  seoImageUrl?: string;
  relatedArticles?: string[];
  isVideo?: boolean;
  /** Vidéo de l’article (lecteur YouTube/Vimeo ou fichier). */
  videoUrl?: string;
  /** Rédacteur signataire (articles déposés par l’espace rédacteur). */
  authorName?: string;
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
  imageUrl?: string;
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
  | "article_bottom"
  | "homepage_after_hero"
  | "homepage_sidebar_2"
  | "homepage_in_feed"
  | "homepage_bottom"
  | "category_top"
  | "category_in_feed"
  | "category_sidebar_2"
  | "article_middle_2"
  | "article_before_related"
  | "actualites_top"
  | "actualites_in_feed";

export type AdSlotFormat = "leaderboard" | "large_banner" | "medium_rectangle" | "mobile_banner" | "inline" | "banner" | "rectangle" | "sidebar";

export type AdSlotConfig = {
  id?: AdSlotName;
  slot: AdSlotName;
  location: "homepage" | "category" | "article" | "actualites";
  format: AdSlotFormat;
  status?: "active" | "inactive";
  label: string;
  placeholder: string;
  active: boolean;
  partnerName?: string;
  mediaUrl?: string;
  mediaType?: "image" | "gif";
  altText?: string;
  targetUrl?: string;
  imageUrl?: string;
  linkUrl?: string;
  width: number;
  height: number;
  aspectRatio: string;
};

export type ConsentPreferences = {
  analytics: boolean;
  adsMeasurement: boolean;
};

export type ConsentRecord = {
  version: string;
  timestamp: string;
  preferences: ConsentPreferences;
};

export type AnalyticsEventType = "page_view" | "heartbeat" | "impression" | "click" | "consent" | "share";

export type AnalyticsDeviceType = "desktop" | "mobile" | "tablet" | "unknown";

export type AnalyticsBrowser = "Chrome" | "Firefox" | "Safari" | "Edge" | "Opera" | "Other";

export type AnalyticsEventPayload = {
  eventType: AnalyticsEventType;
  pagePath?: string;
  articleSlug?: string;
  category?: string;
  /** Emplacement vendu (AdSlotName) ou création partenaire (« bobo-prod:article-milieu »). */
  slotId?: AdSlotName | string;
  targetUrl?: string;
  /** Réseau d'un partage (événement « share »). */
  network?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  consentAnalytics?: boolean;
  consentAds?: boolean;
  consentVersion?: string;
  visitorId?: string | null;
  sessionId?: string | null;
  deviceType?: AnalyticsDeviceType;
  browser?: AnalyticsBrowser;
  country?: string;
  region?: string;
  city?: string;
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
