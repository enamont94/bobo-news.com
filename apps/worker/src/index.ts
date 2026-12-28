import { CATEGORY_IDS, CATEGORY_REGISTRY, classifyArticle, resolveCategory, type CategoryId } from "@bobo/categories";
import { adminCategoriesHandler, adminCategoryDecideHandler, adminCategoryReviewHandler, adminUpdateCategoryHandler, categoryTargets, classificationOverrides, maybeRefreshCategoryStats, publicCategoriesHandler } from "./categories";
import { RSS, SELECT, PUBLISH, rankCategories, quotas, recent as recentSource, withLease, positiveLimit, retryDelay } from "./ops/editorial-schedule";
import { acquireLease, releaseLease } from "./ops/lease";
import { remainingDailyGenerations } from "./content/daily-target";
import { articleIdentifierFromUnknown } from "./article-id";
import { emitStudioWebhook } from "./studio-webhook";
import { hasPublicationPhoto } from "./media/publication-photo";
import { geminiIllustrationsEnabled, type IllustrationEnv } from "./media/illustration/config";
import { ensureIllustrationSchema, isHeldForFactCheck } from "./media/illustration/store";
import { aiShareReached } from "./media/illustration/ai-share";
import { publicationFactHold } from "./media/illustration/orchestrator";
import { illustrationAdmin, illustrationSweep, repairArticle, setImageLock } from "./media/illustration/admin";
import { TECHNICAL, backlogStep, readBacklog, resumeBacklog, startBacklog, stopBacklog, type BacklogState } from "./ops/backlog";
import { freshnessIssue, isDelicate } from "./ops/same-story";
import { allowedByNow, isEditorialPublicationHour } from "./content/publication-window";
import { PHOTO_DUE_WHERE, PHOTO_STRATEGY_COUNTS_SQL, PHOTO_STRATEGY_RECENT_SQL } from "./media/photo-automation";
import { retrofitStatus, rollbackRetrofit } from "./media/photo-retrofit";
import { clearPublicMemoryCache, databaseDegraded, deleteSnapshot, hasSnapshot, publicCacheRule, servePublicCached, storeSnapshot } from "./cache/public-cache";
import { editorialThresholds, atLeast, d1BudgetState, featureOverBudget, flushD1Budget, meterD1, outageSimulationUntil, recordCacheEvent, recordPipelineEvent, unavailableD1 } from "./cache/d1-budget";
import { catalogEntryKey, ensureCatalogSchema, serveList, type CatalogDeps, type ListEntry, type ListSpec } from "./cache/catalog";
import { searchCatalogItems } from "./cache/catalog-search";
import { cacheStats, cronStates, featureBreakdown, pipelineStats, projectDaily, type FeatureRow } from "./ops/mission-control";
import { loadSearchIndex, readManifest, searchIndexEntries, toSearchEntry, updateSearchIndex, type SearchEntry, type SearchTable } from "./cache/search-index";
import { ensureBrandingSchema, brandArticle, brandingStatus, runBrandingSweep } from "./media/photo-branding";
import { normalizeStructuredArticleResponse, type StructuredSection } from "./content/structured-content";
import { getFreeModelCatalog, getModelStats, rankModels, recordLlmCall } from "./content/model-router";
import { workersAiMonthCostUsd } from "./content/workers-ai";
import { alreadyProcessed, configuredLanes, enqueue, enqueueBatch, laneOfQueue, markProcessed, persistDeadLetter } from "./ops/queues";
import { AllProvidersFailedError, countProviderCall, describeBreaker, failover, geminiChat, GeminiError, PROVIDER_ORDER, providerCallsToday, readBreakers, saveBreaker, withBackoff, type BreakerState, type ProviderName } from "./content/ai-providers";
import { canSpendNeurons, DEFAULT_ASSIST_MODELS, DEFAULT_REVIEW_MODELS, DEFAULT_WRITE_MODELS, estimateTokens, FREE_DAILY_NEURONS, neuronCost, neuronsUsedToday, recordNeurons, runWorkersAi, tierForStage, usageSummary, WorkersAiError, type AiBinding } from "./content/workers-ai";
import { hasMalformedStructuredContent } from "./content/structured-content";
import { editorialPreflight, buildReviewPrompt, formatReviewNotes, longFrenchDate, parseReviewResponse, REVIEW_SYSTEM_PROMPT, type ReviewResult } from "./content/editorial-review";
import {
  adminCreatePodcastEpisode,
  adminDeletePodcastEpisode,
  adminGetPodcastEpisode,
  adminListPodcastEpisodes,
  adminReorderPodcastEpisodes,
  adminUpdatePodcastEpisode,
  getPublicPodcastEpisode,
  listPublicPodcastEpisodes,
  recordPodcastPlay,
  uploadPodcastMedia,
} from "./podcasts";
import { getArticleSeo, saveArticleSeo } from "./article-seo";
import { agentLogsHandler, officeHandler } from "./office";
import { adminSaveSocialAccountHandler, adminSocialHandler, publicSocialAccountsHandler } from "./social";
import { publicInstagramReelsHandler, syncInstagramReelsIfStale } from "./instagram-reels";
import { describeShare, logAgent, purgeAgentLogs } from "./agent-logs";
import { computeFunnel } from "./content/publication-funnel";
import { buildConference, findDuplicate, isSensitive, FORMAT_LABELS, type Candidate } from "./content/editorial-conference";
import { advertiseRequestHandler } from "./advertise-request";
import { ensureSupervisorSchema, expectedByHour, runSupervisor, supervisorHealth } from "./supervisor";
import { decideRecommendationHandler, generateInsightsHandler, latestInsightsHandler, metricsHandler, writerStatsHandler } from "./insights";

type Env = Omit<IllustrationEnv, "DB" | "AI" | "MEDIA_BUCKET" | "IMAGES"> & {
  AI_DAILY_USD?: string;
  AI_USD_PER_1000?: string;
  D1_EDITORIAL_ROWS?: string;
  DB: D1Database;
  NEWS_QUEUE: Queue;
  ADMIN_SECRET?: string;
  OPENROUTER_API_KEY?: string;
  /** Secours indépendant (Google AI Studio). Secret facultatif. */
  GEMINI_API_KEY?: string;
  Q_INGESTION?: Queue;
  Q_GENERATION?: Queue;
  Q_VALIDATION?: Queue;
  Q_PUBLICATION?: Queue;
  Q_MEDIA?: Queue;
  Q_SOCIAL?: Queue;
  Q_DEAD_LETTER?: Queue;
  GEMINI_MODEL?: string;
  /** Plafonds de dépense : appels/jour des secours payants, budget IA mensuel (USD). */
  GEMINI_DAILY_CALLS?: string;
  OPENROUTER_DAILY_CALLS?: string;
  AI_MONTHLY_USD?: string;
  OPENROUTER_MODEL?: string;
  OPENROUTER_FALLBACK_MODEL?: string;
  OPENROUTER_REVIEW_MODEL?: string;
  /** Cloudflare Workers AI : moteur de redaction gratuit, utilise en priorite. */
  AI?: AiBinding;
  WORKERS_AI_MODEL?: string;
  WORKERS_AI_REVIEW_MODEL?: string;
  WORKERS_AI_DAILY_NEURONS?: string;
  IMAGE_SEARCH_ENABLED?: string;
  MEDIA_BUCKET?: R2Bucket;
  IMAGES?: ImagesBinding;
  MEDIA_PUBLIC_URL?: string;
  PUBLIC_SITE_URL?: string;
  IMAGE_SEARCH_DAILY_LIMIT?: string;
  IMAGE_SEARCH_TOTAL_LIMIT?: string;
  BRIGHT_DATA_API_KEY?: string;
  BRIGHT_DATA_ZONE?: string;
  BRIGHT_DATA_ENDPOINT?: string;
  APIFY_API?: string;
  APIFY_API_2?: string;
  APIFY_ACTOR_ID?: string;
  PEXELS_API_KEY?: string;
  /** Alertes du superviseur (API Resend). */
  RESEND_API_KEY?: string;
  ALERT_EMAIL_TO?: string;
  ALERT_EMAIL_ESCALATION?: string;
  ALERT_EMAIL_FROM?: string;
  /** Destinataire du formulaire publicité (défaut : bobonews.gestion@gmail.com). */
  ADVERTISE_EMAIL_TO?: string;
  /** Webhook signé vers le Studio (Social Autopilot) : désactivé si absent. */
  STUDIO_WEBHOOK_URL?: string;
  STUDIO_WEBHOOK_SECRET?: string;
  STUDIO_PHOTO_KINDS?: string;
  /** Synchronisation officielle des Reels Instagram (@bobonewscom) via Meta Graph API ou Studio. */
  INSTAGRAM_ACCESS_TOKEN?: string;
  INSTAGRAM_USER_ID?: string;
  STUDIO_INSTAGRAM_REELS_URL?: string;
};

type RouteContext = {
  request: Request;
  env: Env;
  url: URL;
  params: Record<string, string>;
};

type Handler = (context: RouteContext) => Response | Promise<Response>;

type Route = {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
};

type QueueJob = {
  type?: string;
  cluster_id?: number | string;
  article_id?: number | string;
  source_table?: "articles" | "article_drafts";
  force?: boolean | number | string;
  require_apify?: boolean;
  created_at?: string;
  /** Refonte photo : taille du lot et enchaînement automatique. */
  limit?: number;
  chain?: boolean;
  /** Niveau du budget D1 transmis à la file sociale. */
  level?: string;
  /** Lot de publication : identifiant et numéro d'étape. */
  run?: string;
  seq?: number;
};

type ClusterDraftRow = {
  id?: number;
  cluster_id?: number;
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  introduction?: string | null;
  sections_json?: string | null;
  key_takeaways_json?: string | null;
  conclusion?: string | null;
  tags?: string;
  category?: string;
  quality_score?: number;
  status?: string;
  image_url?: string;
  image_alt?: string;
  image_credit?: string;
  image_source?: string;
  image_kind?: string;
  image_query?: string;
  image_search_completed?: number | null;
  image_prompt?: string;
  content_length?: number;
  publication_blocked_reason?: string;
  created_at?: string;
  published_at?: string;
  updated_at?: string;
};

type ClusterSourceRow = {
  raw_item_id: number;
  title?: string;
  url?: string;
  excerpt?: string;
  category?: string;
  published_at?: string;
  source_name?: string;
  image_url?: string;
  image_alt?: string;
  image_source?: string;
  image_kind?: string;
};

type GeneratedDraftPayload = {
  title: string;
  excerpt: string;
  content: string;
  introduction?: string;
  sections?: StructuredSection[];
  keyTakeaways?: string[];
  conclusion?: string | null;
  sectionsJson?: string;
  tags: string[];
  imageQuery?: string;
  imagePrompt?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
  imageSource?: string;
  imageKind?: string;
  qualityScore?: number;
  contentLength?: number;
  publicationBlockedReason?: string;
};

type GenerateDraftResult = {
  ok: boolean;
  message: string;
  draftId?: number;
  qualityScore?: number;
  fallbackKept?: boolean;
  errorStatus?: number;
  errorModel?: string;
};

type SourceRow = {
  id: number;
  name?: string;
  url?: string;
  category?: string;
  active?: number;
};

type ParsedFeedItem = {
  title: string;
  url: string;
  description: string;
  publishedAt?: string;
  imageUrl?: string;
  imageAlt?: string;
};

// Sources de secours stables : les anciennes URLs Google News configurées en
// base peuvent parfois renvoyer des archives au lieu du flux courant.
const FALLBACK_RSS_SOURCES: SourceRow[] = [
  { id: -1, name: "Google News France (7 jours)", url: "https://news.google.com/rss/search?q=actualites+France+when%3A7d&hl=fr&gl=FR&ceid=FR%3Afr", category: "france", active: 1 },
  { id: -2, name: "Google News International (7 jours)", url: "https://news.google.com/rss/search?q=actualites+internationales+when%3A7d&hl=fr&gl=FR&ceid=FR%3Afr", category: "international", active: 1 },
  { id: -3, name: "Google News Politique (7 jours)", url: "https://news.google.com/rss/search?q=actualites+politiques+France+when%3A7d&hl=fr&gl=FR&ceid=FR%3Afr", category: "politique", active: 1 },
  { id: -4, name: "Google News Économie (7 jours)", url: "https://news.google.com/rss/search?q=actualites+economie+entreprises+when%3A7d&hl=fr&gl=FR&ceid=FR%3Afr", category: "economie", active: 1 },
  { id: -5, name: "Google News Technologie (7 jours)", url: "https://news.google.com/rss/search?q=actualites+technologie+IA+when%3A7d&hl=fr&gl=FR&ceid=FR%3Afr", category: "technologie", active: 1 },
  { id: -6, name: "Google News Sport (7 jours)", url: "https://news.google.com/rss/search?q=actualites+sport+when%3A7d&hl=fr&gl=FR&ceid=FR%3Afr", category: "sport", active: 1 },
  { id: -7, name: "Google News Culture (7 jours)", url: "https://news.google.com/rss/search?q=actualites+culture+cinema+musique+when%3A7d&hl=fr&gl=FR&ceid=FR%3Afr", category: "culture", active: 1 },
  { id: -8, name: "Google News Santé (7 jours)", url: "https://news.google.com/rss/search?q=actualites+sante+medecine+when%3A7d&hl=fr&gl=FR&ceid=FR%3Afr", category: "sante", active: 1 },
];

type RawItemRow = {
  id: number;
  title?: string;
  url?: string;
  description?: string;
  category?: string;
  published_at?: string;
  created_at?: string;
  image_url?: string;
  image_alt?: string;
  image_source?: string;
  image_kind?: string;
  image_query?: string;
};

type ClusterRow = {
  id: number;
  title?: string;
  main_title?: string;
  category?: string;
  score?: number;
  item_count?: number;
};

type CategoryRow = {
  id: string;
  slug: string;
  label: string;
  description?: string | null;
  is_active: number;
  display_order: number;
  created_at: string;
  updated_at?: string | null;
};

type ArticleSourceRow = {
  id: string;
  article_id: string;
  source_url: string;
  normalized_url: string;
  publisher?: string | null;
  source_title?: string | null;
  source_excerpt?: string | null;
  source_published_at?: string | null;
  retrieved_at: string;
  reliability_score?: number | null;
  is_primary: number;
};

type ArticleImageRow = {
  id: string;
  article_id: string;
  original_url?: string | null;
  hosted_url: string;
  provider?: string | null;
  license?: string | null;
  attribution?: string | null;
  alt_text?: string | null;
  width?: number | null;
  height?: number | null;
  mime_type?: string | null;
  perceptual_hash?: string | null;
  relevance_score?: number | null;
  validation_status: string;
  rejection_reason?: string | null;
  is_primary: number;
  created_at: string;
  validated_at?: string | null;
};

type ArticleValidationRow = {
  id: string;
  article_id: string;
  validation_type: string;
  severity: string;
  code: string;
  message: string;
  field?: string | null;
  passed: number;
  created_at: string;
};

type PipelineEventRow = {
  id: string;
  article_id?: string | null;
  automation_run_id?: string | null;
  event_type: string;
  previous_status?: string | null;
  new_status?: string | null;
  success: number;
  error_code?: string | null;
  error_message?: string | null;
  duration_ms?: number | null;
  metadata_json?: string | null;
  created_at: string;
};

type PublishingSlotRow = {
  id: string;
  article_id: string;
  scheduled_at: string;
  priority: number;
  status: string;
  attempt_count: number;
  last_attempt_at?: string | null;
  created_at: string;
};

type QueueFailureRow = {
  id: string;
  message_id?: string | null;
  article_id?: string | null;
  automation_run_id?: string | null;
  queue_name: string;
  attempt_count: number;
  payload_json?: string | null;
  error_code?: string | null;
  error_message?: string | null;
  stack_trace?: string | null;
  first_failed_at: string;
  last_failed_at: string;
  resolved_at?: string | null;
};

type SearchLogRow = {
  id: string;
  query: string;
  normalized_query: string;
  result_count: number;
  response_time_ms?: number | null;
  source: string;
  success: number;
  error_code?: string | null;
  created_at: string;
};

type AdminUserRow = {
  id: string;
  email: string;
  display_name?: string | null;
  role: string;
  is_active: number;
  created_at: string;
  last_login_at?: string | null;
};

// Registre officiel partagé (@bobo/categories) : aucune liste de catégories locale.
const allowedCategories: readonly CategoryId[] = CATEGORY_IDS;

const allowedPublicImageKinds = ["specific", "source", "opengraph", "wikimedia", "pexels", "unsplash", "openverse", "stock", "fallback", "editorial", "generated"] as const;
const PUBLIC_IMAGE_KIND_SQL = allowedPublicImageKinds.map((kind) => `'${kind}'`).join(", ");

/**
 * Domaines autorises pour les images publiques.
 * Seules les images provenant de ces domaines (ou de chemins locaux) sont acceptées.
 * Les images hotlinkées depuis des CDN de médias tiers sont rejetées.
 */
const ALLOWED_IMAGE_DOMAINS = new Set([
  // Services d'images libres de droits
  "images.unsplash.com",
  "unsplash.com",
  "images.pexels.com",
  "pexels.com",
  "upload.wikimedia.org",
  "commons.wikimedia.org",
  // Fallbacks locaux
  // CDNs publics autorisés
  "cdn.pixabay.com",
  "pixabay.com",
  "bobonews-automation.nessimrami123.workers.dev",
  // Worker lui-même
  // Note: les images Google Custom Search sont filtrées par kind
]);

/**
 * Domaines médias tiers INTERDITS pour le hotlinking.
 * Ces images ne doivent jamais être servies directement.
 */
const BLOCKED_IMAGE_DOMAINS = new Set([
  "lemonde.fr",
  "bfmtv.com",
  "francetvinfo.fr",
  "france24.com",
  "liberation.fr",
  "lefigaro.fr",
  "lexpress.fr",
  "lepoint.fr",
  "lobs.fr",
  "novethic.fr",
  "rfi.fr",
  "radiofrance.fr",
  "tf1info.fr",
  "cnews.fr",
  "urope1.fr",
  " rtl.fr",
  "sudouest.fr",
  "20minutes.fr",
  "actu.fr",
  "ouest-france.fr",
  "la-croix.com",
  "ladepeche.fr",
  "midilibre.fr",
  "nice-matin.fr",
  "parismatch.com",
  "gala.fr",
  "elle.fr",
  "vogue.fr",
  "gq.com",
  "forbes.com",
  "nytimes.com",
  "washingtonpost.com",
  "bbc.com",
  "cnn.com",
  "reuters.com",
  "apnews.com",
  "bloomberg.com",
]);

function hasConformPublicImage(imageUrl?: string | null, imageKind?: string | null) {
    return Boolean(imageUrl && imageUrl.trim() !== "") && allowedPublicImageKinds.includes((imageKind ?? "") as (typeof allowedPublicImageKinds)[number]);
}

/**
 * Vérifie si une URL d'image provient d'un domaine autorisé.
 */
function isImageDomainAllowed(imageUrl: string): boolean {
  try {
    const url = new URL(imageUrl);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");

    // Les chemins locaux sont toujours autorisés
    if (imageUrl.startsWith("/")) return true;

    // Vérifier les domaines bloqués
    for (const blocked of BLOCKED_IMAGE_DOMAINS) {
      if (hostname === blocked || hostname.endsWith(`.${blocked}`)) {
        return false;
      }
    }

    // Vérifier les domaines autorisés
    for (const allowed of ALLOWED_IMAGE_DOMAINS) {
      if (hostname === allowed || hostname.endsWith(`.${allowed}`)) {
        return true;
      }
    }

    // Par défaut, rejeter les domaines non listés
    return false;
  } catch {
    return false;
  }
}



/**
 * Regle editoriale bloquante Bobo News : un article publie doit faire au minimum
 * 5 000 caracteres (seuil absolu). La cible est 10 000 caracteres.
 * En dessous de 5 000, il reste en brouillon / incomplet et n'est jamais
 * publie automatiquement.
 */
const MIN_PUBLISHED_ARTICLE_CHARACTERS = 5000;
const TARGET_MIN_ARTICLE_LENGTH = 10000;
const STRICT_DRAFT_SYSTEM_PROMPT = `Tu es journaliste a la redaction de Bobo News, un media d'information francais exigeant.
Tu ecris comme dans un grand quotidien : precis, vivant, sobre, agreable a lire.

Selection stricte : refuse les pages de medias, promotions, abonnements et sujets sans faits suffisants. Le nom du media source (Numerama, etc.) ne doit jamais devenir le titre ou le sujet par erreur. Ne paraphrase pas un concurrent. Si aucun angle utile et verifiable ne se degage, quality_score=0. Ne remplis jamais un quota au detriment de la qualite.

Methode journalistique :
- Ecris uniquement en francais, avec des phrases variees et naturelles.
- Trouve un angle : ce qui est nouveau, ce qui change, pourquoi cela compte pour le lecteur.
- Titre : informatif et accrocheur, concret (qui, quoi), sans point d'interrogation racoleur ni majuscules d'emphase, 60 a 90 caracteres.
- Chapo (champ "excerpt") : deux phrases qui donnent l'essentiel et donnent envie de lire.
- Attaque (champ "introduction") : un premier paragraphe concret (un fait, une scene, un chiffre tire des sources), jamais une generalite.
- Corps : paragraphes fluides qui s'enchainent logiquement ; chaque paragraphe apporte une information nouvelle.
- Intertitres : seulement s'ils sont utiles, courts et propres au sujet (ex. « Une facture alourdie pour les communes »).
  INTERDITS comme intertitres : Introduction, Conclusion, Contexte, Les faits, Les faits marquants, Faits principaux,
  Acteurs et reactions, Enjeux, Enjeux et consequences, Ce qui reste incertain, Suite a surveiller, En resume, A retenir,
  Perspectives, Analyse, Bilan.
- Dernier paragraphe (champ "conclusion") : une chute qui ouvre sur la suite concrete (prochaine echeance, decision attendue), sans intertitre et sans « En conclusion ».
- Tournures INTERDITES : « En conclusion », « En somme », « En resume », « Il est important de noter », « Il convient de souligner »,
  « Force est de constater », « Dans un monde ou », « joue un role crucial », « un tournant majeur », « reste a voir »,
  « il est essentiel de », « en effet » en debut de phrase, les enumerations en trois adjectifs, les questions rhetoriques.
- Pas d'opinion personnelle, pas de sensationnalisme, pas de remplissage, aucune repetition.

Exactitude :
- N'invente jamais de fait, de chiffre, de date, de nom, de score, de citation ni de temoignage.
- Les citations entre guillemets sont reprises mot pour mot des sources, jamais inventees.
- Attribue les informations a leur source quand elle est connue : « selon Ouest-France », « d'apres la prefecture »,
  « a indique le ministere dans un communique ». N'attribue rien a un media ou une institution absente des sources fournies.
- Si une information n'est pas confirmee, dis-le clairement.
- Situe chaque fait dans le temps par rapport a la date des sources : ne presente jamais un evenement passe comme a venir.
- Sport : precise si l'evenement est a venir, en cours ou termine ; n'invente jamais le score.
- Politique : distingue faits, reactions et interpretations, sans favoriser un camp.
- Science/tech : explique simplement les notions et precise les limites.

Longueur :
- Minimum absolu : 5 000 caracteres de texte (introduction + sections + conclusion) ; cible 6 000 a 9 000.
- Developpe par l'information (contexte, precedents, chiffres, reactions sourcees, consequences concretes), jamais par le remplissage.
- Si les sources ne permettent pas 5 000 caracteres sans inventer, mets quality_score a 45.

Regles image_prompt : scene editoriale coherente avec le sujet, sans texte, logo ni watermark, cadrage horizontal.`;
const STRUCTURED_CONTENT_SYSTEM_PROMPT = `
Tu dois retourner uniquement un objet JSON valide, sans bloc de code, sans Markdown et sans commentaire.
Structure obligatoire :
{
  "title": "string",
  "excerpt": "1 ou 2 phrases completes",
  "introduction": "1 a 3 paragraphes courts",
  "sections": [{ "heading": "string", "content": "string" }],
  "keyTakeaways": ["3 a 5 phrases completes"],
  "conclusion": "string ou null",
  "slug": "string",
  "tags": ["string"],
  "image_query": "string",
  "image_prompt": "string",
  "image_alt": "string",
  "quality_score": 70
}
Regles de structure : aucun titre ne doit etre recopie dans excerpt, introduction, keyTakeaways ou conclusion. Les titres de sections vont uniquement dans heading. Les contenus doivent etre des phrases completes, sans coupure au milieu d'un mot. keyTakeaways contient 3 a 5 points distincts, sans Markdown ni HTML. Ne concatene jamais plusieurs champs.`;
let editorialMediaSchemaPromise: Promise<void> | null = null;
let analyticsSchemaPromise: Promise<void> | null = null;
const protectedPaths = new Set([
  "/ingest",
  "/cluster",
  "/draft",
  "/draft/all",
  "/publish",
  "/analytics/event",
  "/analytics/summary",
  "/analytics/realtime",
  "/ads/click",
  "/queue-ingest",
  "/queue-cluster",
  "/queue-draft",
  "/admin/pipeline/ingest",
  "/admin/pipeline/cluster",
]);

const routes: Route[] = [
  route("GET", "/health", health),
  route("GET", "/pipeline/health", pipelineHealth),
  route("GET", "/db-test", dbTest),
  route("POST", "/queue-test", queueTest),
  route("GET", "/raw-items/schema", rawItemsSchema),
  route("POST", "/ingest", ingest),
  route("GET", "/raw-items", listRawItems),
  route("POST", "/queue-ingest", queueIngest),
  route("POST", "/admin/pipeline/ingest", adminPipelineIngest),
  route("GET", "/ingest/status", ingestStatus),
  route("GET", "/clusters/schema", clustersSchema),
  route("GET", "/cluster-items/schema", clusterItemsSchema),
  route("GET", "/article-drafts/schema", articleDraftsSchema),
  route("POST", "/cluster", cluster),
  route("GET", "/clusters", listClusters),
  route("GET", "/clusters/:id", getCluster),
  route("GET", "/cluster/status", clusterStatus),
  route("POST", "/queue-cluster", queueCluster),
  route("POST", "/admin/pipeline/cluster", adminPipelineCluster),
  route("GET", "/draft", draft),
  route("POST", "/draft", draft),
  route("POST", "/draft/all", draftAll),
  route("GET", "/drafts", listDrafts),
  route("GET", "/drafts/:id", getDraft),
  route("GET", "/draft/status", draftStatus),
  route("POST", "/queue-draft", queueDraft),
  route("POST", "/publish", publish),
  route("POST", "/analytics/event", analyticsEvent),
  route("POST", "/articles/ask", articleQuestion),
  route("POST", "/contact/advertise", advertiseRequestHandler),
  route("POST", "/writers/login", writerLogin),
  route("GET", "/writers", writersList),
  route("POST", "/writers", writerCreate),
  route("PATCH", "/writers/:id", writerUpdate),
  route("GET", "/writer-submissions", submissionsList),
  route("POST", "/writer-submissions", submissionCreate),
  route("GET", "/writer-submissions/:id", submissionGet),
  route("PATCH", "/writer-submissions/:id", submissionUpdate),
  route("DELETE", "/writer-submissions/:id", submissionDelete),
  route("POST", "/writer-submissions/:id/submit", submissionSubmit),
  route("POST", "/writer-submissions/:id/publish", (context) => submissionReview(context, "publish")),
  route("POST", "/writer-submissions/:id/request-changes", (context) => submissionReview(context, "request-changes")),
  route("POST", "/writer-submissions/:id/reject", (context) => submissionReview(context, "reject")),
  route("PUT", "/writer-uploads", writerUpload),
  route("GET", "/analytics/summary", analyticsSummary),
  route("GET", "/analytics/realtime", analyticsRealtime),
  route("POST", "/ads/click", adClick),
  route("GET", "/ads", listAdSlots),
  route("PUT", "/ads/:slot", saveAdSlot),
  route("POST", "/ads/:slot/media", uploadAdMedia),
  route("GET", "/podcast-episodes", listPublicPodcastEpisodes),
  route("GET", "/podcast-episodes/:slug", getPublicPodcastEpisode),
  route("POST", "/podcast-episodes/:slug/play", recordPodcastPlay),
  route("GET", "/admin/podcast-episodes", adminListPodcastEpisodes),
  route("POST", "/admin/podcast-episodes", adminCreatePodcastEpisode),
  route("POST", "/admin/podcast-episodes/reorder", adminReorderPodcastEpisodes),
  route("GET", "/admin/podcast-episodes/:id", adminGetPodcastEpisode),
  route("PATCH", "/admin/podcast-episodes/:id", adminUpdatePodcastEpisode),
  route("DELETE", "/admin/podcast-episodes/:id", adminDeletePodcastEpisode),
  route("PUT", "/podcast-uploads", uploadPodcastMedia),
  route("GET", "/article-seo/:slug", getArticleSeo),
  route("GET", "/social/accounts", publicSocialAccountsHandler),
  route("GET", "/social/instagram-reels", publicInstagramReelsHandler),
  route("GET", "/admin/social", adminSocialHandler),
  route("PUT", "/admin/social/accounts/:platform", adminSaveSocialAccountHandler),
  route("GET", "/admin/office", officeHandler),
  route("GET", "/admin/agent-logs", agentLogsHandler),
  route("GET", "/admin/insights/metrics", metricsHandler),
  route("GET", "/api/categories", publicCategoriesHandler),
  route("GET", "/categories", publicCategoriesHandler),
  route("GET", "/admin/categories", adminCategoriesHandler),
  route("GET", "/admin/categories/review", adminCategoryReviewHandler),
  route("POST", "/admin/categories/review/:id", adminCategoryDecideHandler),
  route("PATCH", "/admin/categories/:id", adminUpdateCategoryHandler),
  route("GET", "/admin/insights/latest", latestInsightsHandler),
  route("POST", "/admin/insights/generate", (context) => generateInsightsHandler(context, async (systemPrompt, userPrompt) => {
    const result = await openRouterChat(context.env, { systemPrompt, userPrompt, maxTokens: 2500, temperature: 0.3, timeoutMs: 90_000, stage: "insights" });
    return { text: result.text, model: result.model };
  })),
  route("POST", "/admin/insights/recommendations/:id", decideRecommendationHandler),
  route("GET", "/admin/writers/stats", writerStatsHandler),
  route("PUT", "/admin/article-seo/:slug", saveArticleSeo),
  route("GET", "/articles", articlesList),
  route("GET", "/articles/admin", adminArticlesList),
  route("GET", "/articles/admin/stats", adminArticleStats),
  route("GET", "/articles/admin/:id", adminArticleById),
  route("POST", "/articles", createArticleHandler),
  route("POST", "/articles/import", importArticlesHandler),
  route("GET", "/articles/published", articlesList),
  route("GET", "/articles/search", searchPublishedArticles),
  route("GET", "/articles/category/:category", articlesByCategory),
  route("GET", "/articles/id/:id", articlesById),
  route("PATCH", "/articles/:id", updateArticleHandler),
  route("POST", "/articles/:id/publish", publishArticleHandler),
  route("POST", "/articles/:id/force-publish", forcePublishArticleHandler),
  route("POST", "/articles/:id/unpublish", unpublishArticleHandler),
  route("POST", "/articles/:id/archive", archiveArticleHandler),
  route("GET", "/articles/slug/:slug", articlesBySlug),
  route("GET", "/articles/:slug", articlesBySlug),
  route("GET", "/publish/status", publishStatus),
  route("GET", "/admin/pipeline/funnel", pipelineFunnelHandler),
  route("GET", "/admin/editorial/conference", editorialConferenceHandler),
  route("GET", "/admin/supervisor", supervisorStatusHandler),
  route("POST", "/admin/supervisor/run", supervisorRunHandler),
  route("POST", "/admin/drafts/:id/approve-sensitive", approveSensitiveDraftHandler),
  route("GET", "/health/supervisor", publicSupervisorHealthHandler),
  route("POST", "/images/backfill", imagesBackfill),
  route("GET", "/admin/images/backfill-status", imagesBackfillStatus),
  route("GET", "/admin/images/photo-strategy", photoStrategyStatus),
  route("POST", "/admin/images/photo-strategy/run", photoStrategyRun),
  route("POST", "/admin/images/reconcile-local", reconcileLocalArticleImages),
  route("POST", "/articles/:id/image/resolve", resolveArticleImageHandler),
  route("POST", "/articles/:id/image/lock", lockArticleImageHandler),
  route("POST", "/articles/:id/image/unlock", unlockArticleImageHandler),
  route("POST", "/articles/:id/image/reset-search", resetArticleImageHandler),
  route("GET", "/media", mediaListHandler),
  route("GET", "/media/:id", mediaDetailHandler),
  route("GET", "/media/(.*)", serveMediaHandler),
  route("POST", "/media/:id/archive", archiveMediaHandler),
  route("GET", "/admin/image-usage", imageUsageHandler),
  route("GET", "/admin/images/audit", imageAuditHandler),
  route("GET", "/admin/images/retrofit", retrofitStatusHandler),
  route("GET", "/admin/resilience", resilienceStatusHandler),
  route("GET", "/admin/mission-control", missionControlHandler),
  route("POST", "/admin/editorial-run", async ({request, env, url}) => {
    if (!requireAdmin(request, env)) return json({ok:false},401);
    const action = url.searchParams.get("action") ?? "";
    if (!["collect","write","retry","publish","sync","all"].includes(action)) return json({ok:false},400);
    await enqueue(env, {type:"editorial_"+action,created_at:new Date().toISOString()});
    return json({queued:true},202);
  }),
  route("POST", "/admin/resilience/sync", resilienceSyncHandler),
  route("POST", "/admin/images/retrofit/run", retrofitRunHandler),
  route("POST", "/admin/images/retrofit/rollback", retrofitRollbackHandler),
  route("GET", "/admin/images/branding", brandingStatusHandler),
  route("POST", "/admin/images/branding/run", brandingRunHandler),
  route("GET", "/admin/illustrations", (context) => requireAdmin(context.request, context.env) ? illustrationAdmin.status(context.env) : json({ ok: false, error: "Unauthorized" }, 401)),
  route("GET", "/admin/editorial/backlog", async (context) => requireAdmin(context.request, context.env) ? json({ ok: true, backlog: await readBacklog(context.env.DB) }) : json({ ok: false, error: "Unauthorized" }, 401)),
  route("POST", "/admin/editorial/backlog/:action", backlogHandler),
  route("POST", "/admin/illustrations/:action", async (context) => {
    if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
    return illustrationAdmin.act(context.env, context.params.action, await context.request.json().catch(() => ({})) as Record<string, unknown>, (task) => enqueue(context.env, task));
  }),
  route("GET", "/admin/images/provider-test", imageProviderTestHandler),
  route("GET", "/admin/images/download-test", imageDownloadTestHandler),
  route("POST", "/admin/editorial/images/repair-branded", adminRepairBrandedImages),
  route("GET", "/admin/editorial/status", adminEditorialStatus),
  route("POST", "/admin/editorial/post-today", adminPostToday),
  route("POST", "/admin/editorial/publish-conformant", adminPublishConformant),
  route("POST", "/admin/editorial/repair-existing", adminEditorialRepairExisting),
  route("POST", "/admin/editorial/articles/:id/repair", adminEditorialRepairArticle),
  route("POST", "/admin/editorial/articles/:id/recalculate", adminEditorialRecalculateArticle),
  route("POST", "/admin/editorial/generate-missing", adminEditorialGenerateMissing),
  route("GET", "/admin/ai/status", adminAiStatus),
  route("POST", "/admin/ai/test", adminAiTest),
  route("GET", "/admin/editorial/openrouter-diagnostic", adminOpenRouterDiagnostic),
  route("POST", "/admin/editorial/openrouter-diagnostic", adminOpenRouterDiagnostic),
];

export default {
  async fetch(request: Request, rawEnv: Env, ctx?: ExecutionContext): Promise<Response> {
    // Toutes les lectures D1 sont comptées dans le budget quotidien.
    // D1_OUTAGE_SIMULATION = "1" : panne complète simulée (test du secours en production).
    // En-tête x-bobo-simulate-d1-outage: 1 : panne simulée pour CETTE requête seulement
    // (test sans exposer les visiteurs ; aucune bascule globale en mode dégradé).
    const requestSimulation = request.headers.get(SIMULATE_OUTAGE_HEADER) === "1";
    const simulated = requestSimulation || outageSimulated(rawEnv);
    const env: Env = { ...rawEnv, DB: simulated ? unavailableD1() : meterD1(rawEnv.DB), ...(requestSimulation ? { SIMULATED_REQUEST: "1" } : {}) } as Env;
    try {
      const response = await handleFetch(request, env, ctx);
      // Publication ou modification depuis l'administration : copie de secours immédiate.
      if (!simulated && request.method !== "GET" && request.method !== "OPTIONS" && ctx && !/^\/(analytics|ads|admin\/resilience)\b/.test(new URL(request.url).pathname)) ctx.waitUntil(syncResilience(env, { migrate: false, lists: false }).catch(() => undefined));
      return response;
    } finally {
      const flush = flushD1Budget(rawEnv.DB);
      if (ctx) ctx.waitUntil(flush); else await flush;
    }
  },

  async queue(batch: MessageBatch, rawEnv: Env): Promise<void> {
    if (outageSimulated(rawEnv)) { for (const message of batch.messages) message.retry({ delaySeconds: 600 }); return; }
    const env: Env = { ...rawEnv, WORKERS_AI_DAILY_NEURONS: String(workersAiDailyLimit(rawEnv)), DB: meterD1(rawEnv.DB) };
    const budget = await d1BudgetState(rawEnv.DB, { features: true, limit: positiveLimit(rawEnv.D1_EDITORIAL_ROWS,50_000_000) });
    const lane = laneOfQueue(batch.queue);
    for (const message of batch.messages) {
      // File morte : persistance D1 (reprise via « Reprendre les tâches échouées »), jamais de retraitement ici.
      if (lane === "deadLetter") {
        try { await persistDeadLetter(env.DB, message.id, message.body); message.ack(); } catch { message.retry({ delaySeconds: 300 }); }
        continue;
      }
      const job = normalizeQueueJob(message.body);
      // Idempotence : message déjà traité (redélivrance) ignoré.
      if (await alreadyProcessed(env.DB, message.id)) { message.ack(); continue; }

      // Budget D1 entamé (≥ 1 M) ou budget photo du jour dépassé : les travaux photo en lot
      // sont abandonnés (aucun traitement rétroactif), le reste continue.
      if ((atLeast(budget.level, "suspend") || featureOverBudget(budget, "photos")) && ["photo_branding", "photo_retrofit", "image_backfill", "illustration_sweep", "illustration_repair"].includes(String(job.type))) {
        // Jamais en silence : visible dans les journaux et Mission Control.
        console.warn(JSON.stringify({ event: "PHOTO_JOB_SKIPPED", type: job.type, level: budget.level }));
        if (job.type === "illustration_sweep") await logAgent(env, "publication", "warning", "Contrôle des images reporté : quota de lecture de la base atteint");
        message.ack();
        continue;
      }

      await recordQueueEvent(env, job).catch(error=>console.error("queue telemetry",error));

      try {
        await processQueueJob(env, job);
        await markProcessed(env.DB, message.id, lane, job.type);
        message.ack();
      } catch (error) {
        const messageText = error instanceof Error ? error.message : "Unexpected queue error";
        console.error("[queue] job failed", {
          type: job.type ?? "unknown",
          cluster_id: job.cluster_id ?? null,
          error: messageText,
        });
        // Ancienne file : file morte gérée ici. Nouvelles files : Cloudflare déplace le message
        // vers news-dead-letter après max_retries ; on persiste aussi pour ne rien perdre.
        if (message.attempts >= 4) {
          await persistDeadLetter(env.DB, message.id, job).catch(() => undefined);
          if (lane === "legacy") message.ack(); else message.retry({ delaySeconds: retryDelay(message.attempts) });
        } else message.retry({delaySeconds: retryDelay(message.attempts)});
      }
    }
    // Article publié ou modifié par ce message : copie de secours immédiate.
    await syncResilience(env, { migrate: false, lists: false }).catch(() => undefined);
    await flushD1Budget(rawEnv.DB, true);
  },

  scheduled(event: ScheduledController, rawEnv: Env, ctx: ExecutionContext): void {
    // Ancien créneau de la refonte photographique du catalogue, arrêtée définitivement :
    // les anciens articles gardent leur image. Le créneau reste libre (moins de lectures D1).
    if (event.cron === PHOTO_RETROFIT_CRON || outageSimulated(rawEnv)) return;
    const env: Env = { ...rawEnv, WORKERS_AI_DAILY_NEURONS: String(workersAiDailyLimit(rawEnv)), DB: meterD1(rawEnv.DB) };
    ctx.waitUntil(runScheduledWithBudget(event, env, rawEnv, ctx));
  },
};

const SIMULATE_OUTAGE_HEADER = "x-bobo-simulate-d1-outage";

function outageSimulated(env: Env) {
  return outageSimulationUntil((env as unknown as Record<string, unknown>).D1_OUTAGE_SIMULATION) !== null;
}

function requestSimulated(env: Env) {
  return (env as unknown as Record<string, unknown>).SIMULATED_REQUEST === "1";
}

async function runScheduledWithBudget(event: ScheduledController, env: Env, rawEnv: Env, ctx: ExecutionContext) {
  const budget = await d1BudgetState(rawEnv.DB, { features: true, limit: positiveLimit(rawEnv.D1_EDITORIAL_ROWS,50_000_000) });
  let cronOutcome = "ignoré (budget)";
  console.log(JSON.stringify({ stage: "d1_budget", cron: event.cron, ...budget }));
  if (budget.level !== "ok") console.warn(JSON.stringify({ stage: "d1_budget_alert", level: budget.level, rowsRead: budget.rowsRead }));
  try {
    const phase = event.cron;
    if (![RSS, SELECT, GENERATION_CRON].includes(phase)) { cronOutcome = "ancien déclencheur"; return; }
    const ceiling = positiveLimit(env.D1_EDITORIAL_ROWS, 50_000_000);
    if (budget.level === "critical" || budget.rowsRead >= ceiling || (phase !== GENERATION_CRON && budget.rowsRead >= ceiling * 0.9)) return;

    // Superviseur toutes les 5 minutes (indépendant du bail de collecte).
    if (phase === RSS) ctx.waitUntil(runSupervisor(env, supervisorOptions(env)).catch(error => console.error("supervisor",error)));
    await ensurePerformanceIndexes(env).catch(error => console.error("indexes",error));
    const ran = await withLease(env.DB, phase, () => runScheduledAutomation(env, phase));
    if (!ran) { cronOutcome = "déjà en cours"; return; }
    if (phase === SELECT) {
      ctx.waitUntil(recoverPublication(env).catch(error => console.error("recovery",error)));
      if (budget.level === "ok") ctx.waitUntil(maybeRefreshCategoryStats(env.DB));
    }
    if (phase === GENERATION_CRON) {
      await syncResilience(env, { migrate: false, lists: true }).catch(error => console.error("sync",error));
      ctx.waitUntil(syncInstagramReelsIfStale(env).catch((error) => console.error("instagram_reels", error)));
      // Réseaux sociaux : file dédiée (une panne du Studio ne retarde jamais la publication).
      await enqueue(env, { type: "social_notify", level: budget.level, created_at: new Date().toISOString() }).catch(() => emitStudioWebhook(env, budget.level).catch(error => console.error("studio",error)));
    }
    if (phase === RSS && new Date(event.scheduledTime).getUTCMinutes() === 30 && !atLeast(budget.level, "warn")) {
      // Audit progressif du catalogue et remplacement des images fautives, dans la limite des budgets.
      await enqueue(env, { type: "illustration_sweep", created_at: new Date().toISOString() }).catch(error => console.error("illustrations",error));
    }
    if (phase === RSS && new Date(event.scheduledTime).getUTCMinutes() === 0 && !atLeast(budget.level, "warn")) {
      ctx.waitUntil(Promise.allSettled([purgeExpiredAnalytics(env), purgeAgentLogs(env)]));
    }




















    cronOutcome = "ok";
  } catch (error) {
    cronOutcome = `erreur : ${error instanceof Error ? error.message : String(error)}`.slice(0, 200);
    throw error;
  } finally {
    // État des CRON pour Mission Control : une écriture par passage, aucune lecture.
    recordPipelineEvent(`cron_${event.cron.split(" ")[0]}`);
    await env.DB.prepare("INSERT INTO resilience_state (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP")
      .bind(`cron:${event.cron}`, JSON.stringify({ at: new Date().toISOString(), level: budget.level, outcome: cronOutcome })).run().catch(() => undefined);
    await flushD1Budget(rawEnv.DB, true);
  }
}

// Mêmes URL que celles du site (slug officiel du registre).
const RESILIENCE_LISTS = ["", ...CATEGORY_IDS].map((category) => `/articles?limit=500&summary=1${category ? `&category=${encodeURIComponent(category)}` : ""}`);
const SEARCH_SPEC: ListSpec = { key: "search", limit: 1, summary: true };
/** Articles ajoutés à l'index de recherche par passage du cron (lecture bornée). */
const SEARCH_BUILD_PER_RUN = 500;
/** Anciens articles copiés dans R2 par passage du cron (migration progressive et bornée). */
const MIGRATION_PER_RUN = 40;

async function resilienceState(env: Env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS resilience_state (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)").run();
  const rows = (await env.DB.prepare("SELECT key, value FROM resilience_state").all<{ key: string; value: string }>()).results ?? [];
  const state = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  const set = (key: string, value: string | number) => env.DB.prepare("INSERT INTO resilience_state (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP").bind(key, String(value)).run();
  return { state, set };
}

/** Copie R2 de la page publique d'un article (même réponse que l'API). */
async function snapshotArticle(env: Env, slug: string) {
  const url = new URL(`https://snapshot.internal/articles/${encodeURIComponent(slug)}`);
  const matched = matchRoute("GET", url.pathname);
  if (!matched) return "missing-route" as const;
  const response = await matched.route.handler({ request: new Request(url.toString()), env, url, params: matched.params });
  if (response.status === 404) { await deleteSnapshot(env, url); return "removed" as const; }
  return (await storeSnapshot(env, url, response)) ? "written" as const : "failed" as const;
}

/**
 * Copies de secours :
 * 1. tout article publié ou modifié depuis le dernier passage (journal catalog_changes) ;
 * 2. les listes du site (mise à jour partielle) ;
 * 3. quelques anciens articles par passage, jusqu'à couvrir tout le catalogue.
 */
async function syncResilience(env: Env, options: { migrate: boolean; lists: boolean }) {
  await ensureCatalogSchema(env.DB);
  const { state, set } = await resilienceState(env);
  // Une seule synchronisation à la fois ; un passage interrompu libère le verrou après 10 min.
  if (!await acquireLease(env.DB, "resilience_sync", 10 * 60_000)) {
    console.log(JSON.stringify({ stage: "resilience_sync", event: "skipped_busy" }));
    return { skipped: "busy" as const };
  }
  try {
    return await syncResilienceLocked(env, options, state, set);
  } finally {
    await releaseLease(env.DB, "resilience_sync").catch(() => undefined);
  }
}

async function syncResilienceLocked(env: Env, options: { migrate: boolean; lists: boolean }, state: Record<string, string>, set: (key: string, value: string | number) => Promise<unknown>) {
  const report = { changed: 0, written: 0, removed: 0, lists: 0, migrated: 0, migrationDone: state.migration_done === "1", searchUpdated: 0, searchIndexed: 0, searchComplete: state.search_complete === "1" };

  // 1. Articles modifiés ou publiés (copie immédiate).
  const cursor = Number(state.detail_cursor ?? 0);
  const changes = (await env.DB.prepare("SELECT id, tbl, row_id FROM catalog_changes WHERE id > ? ORDER BY id LIMIT 200").bind(cursor).all<{ id: number; tbl: string; row_id: string }>()).results ?? [];
  if (changes.length) {
    const slugs = new Set<string>();
    for (const tbl of ["articles", "article_drafts"]) {
      const ids = [...new Set(changes.filter((change) => change.tbl === tbl).map((change) => String(change.row_id)))];
      for (let start = 0; start < ids.length; start += 50) {
        const chunk = ids.slice(start, start + 50);
        const rows = (await env.DB.prepare(`SELECT slug FROM ${tbl} WHERE id IN (${chunk.map(() => "?").join(",")}) AND slug IS NOT NULL`).bind(...chunk).all<{ slug: string }>()).results ?? [];
        for (const row of rows) slugs.add(row.slug);
      }
    }
    report.changed = slugs.size;
    // Index de recherche : seuls les articles modifiés sont relus et remis à jour.
    if (env.MEDIA_BUCKET && (await readManifest(env.MEDIA_BUCKET)).segments.length) {
      const keys = [...new Map(changes.map((change) => [`${change.tbl}:${change.row_id}`, { tbl: change.tbl as SearchTable, id: String(change.row_id) }])).values()];
      const loaded = await catalogDeps(env).loadChanged(keys);
      const upserts: SearchEntry[] = [];
      const removals: Array<{ tbl: SearchTable; id: string }> = [];
      for (const key of keys) {
        const entry = loaded.get(catalogEntryKey(key.tbl, key.id));
        if (entry) upserts.push(toSearchEntry(key.tbl, key.id, presentListItem(entry.item, SEARCH_SPEC) as Record<string, unknown>, entry.meta.time));
        else removals.push(key);
      }
      await updateSearchIndex(env.MEDIA_BUCKET, upserts, removals);
      report.searchUpdated = upserts.length + removals.length;
    }
    for (const slug of slugs) {
      const outcome = await snapshotArticle(env, slug);
      if (outcome === "written") report.written++;
      if (outcome === "removed") report.removed++;
    }
    await set("detail_cursor", changes[changes.length - 1].id);
  }

  // 2. Listes du site : à jour même sans visite (mise à jour partielle, peu de lignes lues).
  if (options.lists) {
    for (const path of RESILIENCE_LISTS) {
      const url = new URL(`https://snapshot.internal${path}`);
      await catalogListResponse({ env, url, request: new Request(url.toString()), params: {} } as RouteContext).then(() => report.lists++).catch(() => undefined);
    }
  }

  // 3. Migration progressive des anciens articles (sans toucher à leurs images ni relancer d'IA).
  if (options.migrate && state.migration_done !== "1") {
    let budget = MIGRATION_PER_RUN;
    for (const tbl of ["article_drafts", "articles"] as const) {
      if (budget <= 0) break;
      const key = `migration_cursor_${tbl}`;
      const from = Number(state[key] ?? 0);
      if (state[`${key}_done`] === "1") continue;
      const requested = budget;
      const rows = (await env.DB.prepare(`SELECT id, slug FROM ${tbl} WHERE status = 'published' AND id > ? AND slug IS NOT NULL ORDER BY id LIMIT ?`).bind(from, requested).all<{ id: number; slug: string }>()).results ?? [];
      for (const row of rows) {
        const url = new URL(`https://snapshot.internal/articles/${encodeURIComponent(row.slug)}`);
        if (!(await hasSnapshot(env, url))) { if ((await snapshotArticle(env, row.slug)) === "written") report.migrated++; }
        budget--;
      }
      if (rows.length) await set(key, rows[rows.length - 1].id);
      if (rows.length < requested) await set(`${key}_done`, "1");
    }
    const after = await resilienceState(env);
    if (after.state.migration_cursor_article_drafts_done === "1" && after.state.migration_cursor_articles_done === "1") { await set("migration_done", "1"); report.migrationDone = true; }
    await set("migrated_total", Number(state.migrated_total ?? 0) + report.migrated);
  }

  // 4. Index de recherche : construction progressive (500 articles par passage, lus une fois).
  if (options.migrate && state.search_complete !== "1" && env.MEDIA_BUCKET) {
    const upserts: SearchEntry[] = [];
    const done: Record<string, boolean> = {};
    for (const tbl of ["article_drafts", "articles"] as const) {
      const key = `search_cursor_${tbl}`;
      if (state[`${key}_done`] === "1") { done[tbl] = true; continue; }
      const from = state[key] ?? (tbl === "article_drafts" ? "0" : "");
      const columns = tbl === "articles" ? "*" : `${DRAFT_PUBLIC_COLUMNS}, status`;
      const rows = (await env.DB.prepare(`SELECT ${columns} FROM ${tbl} WHERE status = 'published' AND id > ? ORDER BY id LIMIT ?`).bind(tbl === "article_drafts" ? Number(from) : from, SEARCH_BUILD_PER_RUN).all<Record<string, unknown>>()).results ?? [];
      for (const row of rows) {
        if (!isPublicListRow(row as never)) continue;
        const entry = catalogEntryFromRow(tbl, row);
        upserts.push(toSearchEntry(tbl, String(row.id), presentListItem(entry.item, SEARCH_SPEC) as Record<string, unknown>, entry.meta.time));
      }
      if (rows.length) await set(key, String(rows[rows.length - 1].id));
      if (rows.length < SEARCH_BUILD_PER_RUN) { await set(`${key}_done`, "1"); done[tbl] = true; }
      if (rows.length) break; // une table par passage : budget de lecture constant
    }
    const complete = Boolean(done.article_drafts && done.articles);
    if (upserts.length || complete) await updateSearchIndex(env.MEDIA_BUCKET, upserts, [], { complete });
    if (complete) await set("search_complete", "1");
    report.searchIndexed = upserts.length;
    report.searchComplete = complete;
  }

  // Journal borné : seuls les 5 000 derniers changements sont gardés.
  if (changes.length) await env.DB.prepare("DELETE FROM catalog_changes WHERE id < ?").bind(changes[changes.length - 1].id - 5000).run();
  console.log(JSON.stringify({ stage: "resilience_sync", ...report }));
  return report;
}

async function handleFetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
  {
    if (request.method === "OPTIONS") {
      return withCors(new Response(null, { status: 204 }));
    }

    const url = new URL(request.url);

    if (isProtectedPath(url.pathname) && !requireAdmin(request, env)) {
      return json({ ok: false, error: "Unauthorized" }, 401);
    }

    const matched = matchRoute(request.method, url.pathname);

    if (!matched) {
      return json({ error: "Not found", path: url.pathname }, 404);
    }

    // Lectures publiques : cache mémoire + copie de secours R2 si D1 est indisponible.
    const baseRule = publicCacheRule(request.method, url, request.headers.has("Authorization"));
    if (baseRule) {
      // Plus le budget D1 du jour est entamé, plus les réponses restent longtemps en mémoire.
      const level = requestSimulated(env) ? "ok" as const : (await d1BudgetState(env.DB,{limit:positiveLimit(env.D1_EDITORIAL_ROWS,50_000_000)}).catch(() => ({ level: "ok" as const }))).level;
      const list = ["/articles","/articles/published","/articles/search"].includes(url.pathname) || url.pathname.startsWith("/articles/category/");
      const cacheRule = { ...baseRule, ttlMs: list ? Math.min(30000,baseRule.ttlMs) : baseRule.ttlMs * (atLeast(level, "protect") ? 10 : atLeast(level, "economy") ? 3 : 1) };
      const waitUntil = (promise: Promise<unknown>) => { if (ctx) ctx.waitUntil(promise); else void promise.catch(() => undefined); };
      const simulation = requestSimulated(env) ? { bypassMemory: true, simulatedOutage: true } : {};
      return withCors(await servePublicCached(env, url, cacheRule, async () => matched.route.handler({ request, env, url, params: matched.params }), waitUntil, simulation));
    }

    try {
      return withCors(await matched.route.handler({ request, env, url, params: matched.params }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected Worker error";
      return json({ error: message }, 500);
    }
  }
}

function isProtectedPath(pathname: string) {
  return /^\/drafts(?:\/|$)/.test(pathname) || protectedPaths.has(pathname.replace(/\/$/, ""));
}

function requireAdmin(request: Request, env: Env) {
  const auth = request.headers.get("Authorization");
  return Boolean(env.ADMIN_SECRET && auth === `Bearer ${env.ADMIN_SECRET}`);
}

function health({ env }: RouteContext) {
  // Aucune lecture D1 : indique seulement la version et si la panne D1 simulée est active.
  const until = outageSimulationUntil((env as unknown as Record<string, unknown>).D1_OUTAGE_SIMULATION);
  return json({ ok: true, service: "bobonews-automation", photoTrackingVersion: 2, aiEngine: 2, resilienceVersion: 3, d1OutageSimulation: until !== null, d1OutageSimulationUntil: until === null ? null : Number.isFinite(until) ? new Date(until).toISOString() : "indéfini" });
}

async function pipelineHealth({ env }: RouteContext) {
  await ensureEditorialMediaSchema(env);

  const [lastRun, lastPublished, draftCount, rawItemCount, clusterCount] = await Promise.all([
    env.DB.prepare("SELECT * FROM automation_runs ORDER BY started_at DESC LIMIT 1").first<{
      id: string;
      status: string;
      started_at: string;
      completed_at: string;
      articles_published: number;
      error_message: string;
    }>(),
    env.DB.prepare("SELECT published_at FROM article_drafts WHERE status = 'published' ORDER BY published_at DESC LIMIT 1").first<{ published_at: string }>(),
    env.DB.prepare("SELECT COUNT(*) as count FROM article_drafts WHERE status = 'draft'").first<{ count: number }>(),
    env.DB.prepare("SELECT COUNT(*) as count FROM raw_items").first<{ count: number }>(),
    env.DB.prepare("SELECT COUNT(*) as count FROM clusters").first<{ count: number }>(),
  ]);

  const lastPublishedAt = lastPublished?.published_at;
  const hoursSinceLastPublication = lastPublishedAt
    ? (Date.now() - new Date(lastPublishedAt).getTime()) / (1000 * 60 * 60)
    : null;

  const alerts: string[] = [];
  if (hoursSinceLastPublication !== null && hoursSinceLastPublication > 12) {
    alerts.push(`Aucune publication depuis ${Math.round(hoursSinceLastPublication)} heures.`);
  }
  if (lastRun?.status === "failed") {
    alerts.push(`Dernière exécution échouée: ${lastRun.error_message ?? "erreur inconnue"}`);
  }
  if (draftCount && draftCount.count === 0 && rawItemCount && rawItemCount.count > 0) {
    alerts.push("Aucun draft généré malgré des données brutes disponibles.");
  }

  return json({
    ok: true,
    pipeline: {
      lastRun: lastRun ? {
        id: lastRun.id,
        status: lastRun.status,
        startedAt: lastRun.started_at,
        completedAt: lastRun.completed_at,
        articlesPublished: lastRun.articles_published,
      } : null,
      lastPublishedAt,
      hoursSinceLastPublication: hoursSinceLastPublication ? Math.round(hoursSinceLastPublication * 10) / 10 : null,
      draftCount: draftCount?.count ?? 0,
      rawItemCount: rawItemCount?.count ?? 0,
      clusterCount: clusterCount?.count ?? 0,
      alerts,
      healthy: alerts.length === 0,
    },
  });
}

async function purgeExpiredAnalytics(env: Env) {
  const now = new Date();
  if (now.getUTCHours() !== 3) {
    return { purged: false, reason: "Runs only at 03:00 UTC" };
  }

  // created_at est au format SQLite ("YYYY-MM-DD HH:MM:SS") : comparer avec
  // datetime() plutot qu'avec une date ISO, dont le "T" fausse l'ordre lexical.
  const trafficResult = await env.DB.prepare(`DELETE FROM traffic_events WHERE created_at < datetime('now', '-395 days')`).run();
  const adResult = await env.DB.prepare(`DELETE FROM ad_events WHERE created_at < datetime('now', '-395 days')`).run();
  // Les battements "en direct" n'ont d'interet que sur quelques jours.
  await env.DB.prepare(`DELETE FROM traffic_events WHERE event_type = 'heartbeat' AND created_at < datetime('now', '-3 days')`).run();

  return {
    purged: true,
    trafficDeleted: trafficResult.meta?.changes ?? 0,
    adDeleted: adResult.meta?.changes ?? 0,
  };
}

const GENERATION_CRON = PUBLISH;
/** Lot horaire de la refonte photographique (filet de sécurité de l'enchaînement automatique). */
const PHOTO_RETROFIT_CRON = "20 * * * *";


/** Objectif quotidien, jour civil en Europe/Paris. */
const HOURLY_ARTICLES_PER_DAY = 18;
const HOURLY_MAX_CATEGORY_ATTEMPTS = 8;

/**
 * Creneau editorial horaire : publie UN article dans la rubrique la moins
 * servie du jour (a egalite, rotation selon l'heure pour alterner les themes).
 * On tente d'abord un brouillon recent deja pret, sinon on en redige un.
 * Si la rubrique n'a aucun sujet exploitable, on passe a la suivante.
 */
async function runHourlyEditorialSlot(env: Env) {

  const startedAt = Date.now();
  const today = getTodayParisDateStr();
  const targets = await getMissingEditorialTargets(env, today, 99);
  const notes: string[] = [];
  if (targets.publishedToday >= HOURLY_ARTICLES_PER_DAY) {
    return { published: 0, category: null as string | null, source: "daily_target_reached", tried: [] as string[], notes };
  }
  const parisHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const allowed = allowedByNow(expectedByHour(parisHour), HOURLY_ARTICLES_PER_DAY);
  if (targets.publishedToday >= allowed) {
    notes.push(`rythme du jour : ${targets.publishedToday} article(s) publiés, ${allowed} permis à ${parisHour} h`);
    return { published: 0, category: null as string | null, source: "paced", tried: [] as string[], notes };
  }

  // 1. Rattrapage : un brouillon recent presque pret (trop court ou refuse pour
  //    une erreur corrigeable) est complete/corrige puis relu, avant toute
  //    nouvelle redaction. Les modeles gratuits echouent souvent : ne pas
  //    jeter un travail deja fait.
  try {
    const salvage = await salvageRecentDraft(env);
    notes.push(`rattrapage: ${salvage.reason}`);
    if (salvage.published) return { published: 1, category: salvage.category ?? null, source: "salvaged", tried: [] as string[], notes };
  } catch (error) {
    notes.push(`rattrapage: erreur ${error instanceof Error ? error.message : String(error)}`.slice(0, 200));
  }

  const order = rankCategories(targets.categories, Date.now(), Object.fromEntries(Object.entries(targets.categories).map(([k, v]) => [k, v.target])));

  // 2. Nouvelle redaction : on enchaine les rubriques tant qu'il reste du temps
  //    (une execution planifiee est limitee a 15 minutes).
  const tried: string[] = [];
  let draftingAttempts = 0;
  for (const category of order.slice(0, HOURLY_MAX_CATEGORY_ATTEMPTS)) {
    if (tried.length && Date.now() - startedAt > HOURLY_NEW_ATTEMPT_BUDGET_MS) {
      notes.push("budget de temps atteint");
      break;
    }
    tried.push(category);
    const fromDraft = await autoPublishConformantDrafts(env, 20, { category, maxPublish: 1 });
    if (fromDraft.published > 0) return { published: 1, category, source: "draft", tried, notes };

    if (draftingAttempts >= 3) break;
    const generated = await runGenerateMissing(env, {
      dryRun: false,
      categories: [category],
      targetPerCategory: (targets.categories[category]?.publishedValid ?? 0) + 1,
    });
    if ((generated.categories[category]?.generated ?? 0) > 0) draftingAttempts++;
    if (generated.publishedNow > 0) return { published: 1, category, source: "generated", tried, notes };
    const blocked = (generated.blockedArticles ?? []) as Array<{ reason?: string; contentLength?: number }>;
    notes.push(`${category}: ${blocked.length ? blocked.map((item) => `${item.reason ?? "?"} (${item.contentLength ?? 0} car.)`).join(" ; ") : (generated.categories[category]?.generated ?? 0) > 0 ? "genere sans publication" : "aucun sujet eligible"}`.slice(0, 400));
    if (generated.openRouterOutage) break;
  }

  return { published: 0, category: null, source: "nothing_publishable", tried, notes };
}

const HOURLY_NEW_ATTEMPT_BUDGET_MS = 5 * 60_000;
/** Second article d'un créneau seulement si le premier a abouti en moins de 6 min. */
const CATCH_UP_WINDOW_MS = 6 * 60_000;
/** Retard (articles) sur la trajectoire du jour à partir duquel un créneau peut publier deux articles. */
const CATCH_UP_DEFICIT = 3;
const SALVAGE_MIN_CHARACTERS = 2_500;

/** Complete ou corrige le brouillon recent le plus prometteur, puis le relit et le publie s'il est approuve. */
async function salvageRecentDraft(env: Env): Promise<{ published: boolean; reason: string; category?: string }> {
  await ensureGenerationTrackingColumns(env);
  await ensureColumn(env, "article_drafts", await getTableColumns(env, "article_drafts"), "salvage_attempts", "INTEGER NOT NULL DEFAULT 0");
  const draft = await env.DB.prepare(`
    SELECT * FROM article_drafts
    WHERE status IN ('draft', 'review_rejected')
      AND created_at >= datetime('now', '-2 days')
      AND EXISTS (SELECT 1 FROM cluster_items ci JOIN raw_items r ON r.id=ci.raw_item_id WHERE ci.cluster_id=article_drafts.cluster_id AND datetime(r.published_at) BETWEEN datetime('now','-1 day') AND datetime('now'))
      AND LENGTH(COALESCE(content, '')) >= ?
      AND COALESCE(salvage_attempts, 0) < 2
      AND COALESCE(category, '') <> ''
    ORDER BY (status = 'review_rejected') ASC, LENGTH(content) DESC, created_at DESC
    LIMIT 1
  `).bind(SALVAGE_MIN_CHARACTERS).first<ClusterDraftRow & { status?: string; review_notes?: string | null }>();
  if (!draft) return { published: false, reason: "aucun brouillon recuperable" };

  const id = Number(draft.id);
  await env.DB.prepare("UPDATE article_drafts SET salvage_attempts = COALESCE(salvage_attempts, 0) + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(id).run();
  let content = draft.content ?? "";

  // Une URL issue du flux ne constitue pas une preuve de droits.
  if (await needsLicensedPhoto(env,draft)) {
    const image = await repairImageForArticle(env, {
      id,
      title: draft.title ?? "",
      category: draft.category ?? "",
      tags: typeof draft.tags === "string" ? draft.tags.split(",").map((tag: string) => tag.trim()).filter(Boolean) : [],
      clusterId: draft.cluster_id ?? undefined,
    });
    if (!image?.imageUrl) {
      await env.DB.prepare("UPDATE article_drafts SET publication_blocked_reason='PHOTO_RIGHTS_OR_HD_UNVERIFIED' WHERE id=? AND status <> 'published' AND COALESCE(publication_blocked_reason,'') <> 'FACT_CHECK_REQUIRED'").bind(id).run();
      return { published: false, reason: `#${id} toujours sans photo` };
    }
    draft.image_url = image.imageUrl;
    draft.image_kind = image.imageKind;
  }
  let sectionsJson = (draft as any).sections_json ?? null;

  if (draft.status === "review_rejected" && draft.review_notes) {
    const corrected = await correctDraftFromReview(env, { ...draft, content }, draft.review_notes);
    if (!corrected) return { published: false, reason: `#${id} correction impossible` };
    content = corrected;
    await saveCorrectedDraft(env, id, content);
  }

  for (let pass = 0; pass < 2 && content.trim().length < MIN_PUBLISHED_ARTICLE_CHARACTERS; pass++) {
    const extension = await enrichDraftContent(env, { ...draft, content });
    if (!extension.ok || !extension.content || extension.content.trim().length <= content.trim().length) break;
    const addition = extension.content.slice(content.length).trim();
    content = extension.content;
    sectionsJson = appendSectionToJson(sectionsJson, pass === 0 ? "Contexte et perspectives" : "Ce qu’il faut suivre", addition);
    await env.DB.prepare("UPDATE article_drafts SET content = ?, sections_json = ?, content_length = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(content, sectionsJson, content.trim().length, id).run();
  }

  const validation = await validatePublicArticle(env, { id, content, imageUrl: draft.image_url, imageKind: draft.image_kind, sourceTable: "article_drafts" });
  if (!validation.valid) return { published: false, reason: `#${id} ${validation.reason} (${content.trim().length} car.)` };

  let review = await reviewDraftBeforePublication(env, { ...draft, content });
  if (review.status === "rejected") {
    const corrected = await correctDraftFromReview(env, { ...draft, content }, formatReviewNotes(review.result));
    if (corrected) {
      content = corrected;
      await saveCorrectedDraft(env, id, content);
      review = await reviewDraftBeforePublication(env, { ...draft, content });
    }
  }
  if (review.status !== "approved") {
    return { published: false, reason: `#${id} relecture ${review.status}${review.status === "rejected" ? ` : ${formatReviewNotes(review.result).slice(0, 160)}` : ""}` };
  }

  const finalCheck = await validateDraftForPublication(env, { ...draft, content });
  if (!finalCheck.ok) return { published: false, reason: finalCheck.reason ?? "validation" };
  // Garde d'idempotence : un brouillon déjà publié par un passage concurrent n'est pas republié.
  const salvaged = await env.DB.prepare("UPDATE article_drafts SET status = 'published', published_at = CURRENT_TIMESTAMP, publication_blocked_reason = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status <> 'published'").bind(id).run();
  if (!salvaged.meta?.changes) return { published: false, reason: `#${id} déjà publié par un autre passage` };
  publicationCommitted();
  console.log(JSON.stringify({ stage: "scheduled", event: "draft_salvaged", draftId: id, length: content.trim().length }));
  return { published: true, reason: `#${id} publie apres rattrapage`, category: draft.category ?? undefined };
}

async function saveCorrectedDraft(env: Env, id: number, content: string) {
  await env.DB.prepare(`
    UPDATE article_drafts
    SET content = ?, content_length = ?, status = 'draft', review_status = NULL, review_notes = NULL,
        publication_blocked_reason = NULL, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(content, content.trim().length, id).run();
}

/**
 * Corrige un brouillon a partir des remarques du relecteur (erreur temporelle,
 * fait non source, mention d'un media...) sans le raccourcir. Retourne le
 * texte corrige, ou null si la correction n'est pas exploitable.
 */
async function correctDraftFromReview(env: Env, draft: ClusterDraftRow, reviewNotes: string): Promise<string | null> {
  const original = (draft.content ?? "").trim();
  if (!original) return null;
  try {
    const result = await openRouterChat(env, {
      systemPrompt: "Tu es secretaire de redaction. Tu corriges un article de presse a partir des remarques d'un relecteur. Tu supprimes ou reformules uniquement les passages fautifs (erreur de date, fonction attribuee a tort, fait ou chiffre non source, mention d'un autre media). Tu ne rajoutes aucun fait nouveau. Tu conserves la longueur, la structure en paragraphes et le ton. Reponds uniquement avec l'article corrige complet, en texte brut, sans titre, sans Markdown, sans commentaire.",
      userPrompt: `Date du jour : ${longFrenchDate(getTodayParisDateStr())}. Tes connaissances generales peuvent etre perimees : en cas de doute sur qui occupe une fonction, formule sans nommer le titulaire (« le president americain », « le gouvernement »).\n\nRemarques du relecteur :\n${reviewNotes.slice(0, 1500)}\n\nTitre : ${draft.title}\n\nArticle a corriger :\n${original.slice(0, 16_000)}`,
      temperature: 0.2,
      maxTokens: 8_000,
      timeoutMs: 180_000,
      stage: "openrouter_correct",
      ref: draft.id,
    });
    const corrected = result.text.replace(/^```[a-z]*\s*|\s*```$/g, "").trim();
    if (corrected.length < Math.min(original.length * 0.85, MIN_PUBLISHED_ARTICLE_CHARACTERS)) return null;
    return corrected;
  } catch (error) {
    if (isOpenRouterOutage(error)) throw error;
    return null;
  }
}

/**
 * Réparations automatiques autorisées du superviseur (jamais de publication sans relecture) :
 * - IA indisponible : levée du verrou « allocation épuisée » du jour (bascule sur la chaîne
 *   de modèles Workers AI, puis OpenRouter si sa clé est valide) ;
 * - pas de publication, brouillons bloqués ou retard : un créneau de secours mis en file,
 *   sous bail de 30 min (idempotent) ;
 * - baux éditoriaux expirés : purgés (un passage interrompu ne bloque pas le suivant).
 */
/** Sondes actives du superviseur : fournisseurs IA, file morte, D1 et R2 (lectures bornées). */
function supervisorOptions(env: Env) {
  return {
    healer: (incidents: Array<{ key: string }>) => healPipeline(env, incidents),
    probes: async () => {
      const [providers, dlq, d1Ok, r2Ok] = await Promise.all([
        providerStatuses(env).catch(() => undefined),
        env.DB.prepare("SELECT COUNT(*) AS n FROM editorial_dlq").first<{ n: number }>().then((row) => Number(row?.n ?? 0)).catch(() => null),
        env.DB.prepare("SELECT 1 AS ok").first().then(() => true).catch(() => false),
        env.MEDIA_BUCKET ? env.MEDIA_BUCKET.head("search/v1/manifest.json").then(() => true).catch(() => false) : Promise.resolve(null),
      ]);
      return { providers, deadLetters: dlq, d1Ok, r2Ok };
    },
  };
}

async function healPipeline(env: Env, incidents: Array<{ key: string }>): Promise<string[]> {
  const keys = new Set(incidents.map((incident) => incident.key));
  const actions: string[] = [];
  const expired = await env.DB.prepare("DELETE FROM editorial_leases WHERE expires <= unixepoch() AND phase <> 'rescue'").run().catch(() => null);
  if (expired?.meta?.changes) actions.push(`${expired.meta.changes} bail(aux) expiré(s) purgé(s)`);
  if (keys.has("AI_UNAVAILABLE")) {
    const cleared = await env.DB.prepare("UPDATE workers_ai_usage SET exhausted = 0, exhausted_at = NULL WHERE day = ? AND exhausted = 1").bind(new Date().toISOString().slice(0, 10)).run().catch(() => null);
    actions.push(cleared?.meta?.changes ? "verrou d'allocation Workers AI levé" : "IA : chaîne de modèles de secours active, aucun verrou à lever");
  }
  if (keys.has("QUEUE_DEAD_LETTERS")) {
    // Reprise bornée (10 tâches recuperables, sous bail) : les autres restent pour l'administrateur.
    await enqueue(env, { type: "editorial_retry", created_at: new Date().toISOString() });
    actions.push("reprise des tâches en file morte demandée");
  }
  if (["NO_PUBLICATION_2H", "BACKLOG_BLOCKED", "DAILY_TARGET_LATE", "AI_UNAVAILABLE"].some((key) => keys.has(key))) {
    const queued = await recoverPublication(env);
    if (queued) actions.push("créneau de publication de secours mis en file");
  }
  if (actions.length) await logAgent(env, "superviseur", "warning", "Récupération automatique", actions.join(" · ")).catch(() => undefined);
  return actions;
}

// Le cron normal est indépendant de la file. Un seul secours par demi-heure,
 // uniquement si aucun créneau récent n’a démarré et si des sujets datés existent.
async function recoverPublication(env: Env): Promise<boolean> {
  const last = await env.DB.prepare("SELECT started_at FROM automation_runs WHERE cron=? ORDER BY started_at DESC LIMIT 1").bind(PUBLISH).first<{started_at:string}>();
  if (last && Date.now()-Date.parse(last.started_at)<22*60000) return false;
  await ensureIllustrationSchema(env.DB);
  const recent = await env.DB.prepare("SELECT 1 FROM article_drafts WHERE publication_batch IS NULL AND status='published' AND published_at >= datetime('now','-2 hours') LIMIT 1").first();
  if (recent) return false;
  const eligible = await env.DB.prepare("SELECT 1 FROM raw_items WHERE created_at>=datetime('now','-24 hours') AND datetime(published_at) BETWEEN datetime('now','-24 hours') AND datetime('now') LIMIT 1").first();
  if (!eligible) return false;
  const claimed = await env.DB.prepare(`INSERT INTO editorial_leases VALUES ('rescue','supervisor',unixepoch()+1800)
    ON CONFLICT(phase) DO UPDATE SET expires=excluded.expires WHERE editorial_leases.expires<=unixepoch()`).run();
  if (!claimed.meta.changes) return false;
  await enqueue(env, {type:"editorial_publish",created_at:new Date().toISOString()});
  return true;
}

async function runScheduledAutomation(env: Env, cron: string) {
  const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = new Date().toISOString();

  console.log(JSON.stringify({
    stage: "scheduled",
    event: "run_start",
    runId,
    cron,
    startedAt,
  }));

  try {
    // Record the automation run
    await ensureEditorialMediaSchema(env);
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS automation_runs (
        id TEXT PRIMARY KEY,
        cron TEXT,
        status TEXT DEFAULT 'running',
        started_at TEXT,
        completed_at TEXT,
        articles_discovered INTEGER DEFAULT 0,
        articles_generated INTEGER DEFAULT 0,
        articles_published INTEGER DEFAULT 0,
        articles_failed INTEGER DEFAULT 0,
        error_message TEXT
      )
    `).run();

    await ensureColumn(env,"automation_runs",await getTableColumns(env,"automation_runs"),"details","TEXT").catch(error=>console.error("run details",error));
    await env.DB.prepare(`
      INSERT INTO automation_runs (id, cron, status, started_at)
      VALUES (?, ?, 'running', ?)
    `).bind(runId, cron, startedAt).run();

    let totalPublished = 0;
    let discovered = 0;
    if (cron === RSS) {

      const ingestResult = await ingestActiveSources(env);
      console.log(JSON.stringify({
        stage: "scheduled",
        event: "ingestion_complete",
        runId,
        inserted: ingestResult.inserted,
        failedSources: ingestResult.failed_source_ids.length,
      }));
      await logAgent(
        env,
        "veille",
        ingestResult.inserted > 0 ? "success" : ingestResult.failed_source_ids.length ? "warning" : "info",
        ingestResult.inserted > 0 ? `Collecte RSS : ${ingestResult.inserted} nouveau(x) sujet(s)` : "Collecte RSS : rien de nouveau",
        ingestResult.failed_source_ids.length ? `${ingestResult.failed_source_ids.length} flux RSS injoignable(s) sur ce passage` : null,
        runId,
      );

      discovered = ingestResult.inserted;
      if (ingestResult.source_count && ingestResult.failed_source_ids.length === ingestResult.source_count) throw Error("RSS: lot inaccessible");
    } else if (cron === SELECT) {
      console.log(JSON.stringify({
        stage: "scheduled",
        event: "clustering_start",
        runId,
      }));

      const clusterResult = await clusterPendingRawItems(env);
      console.log(JSON.stringify({
        stage: "scheduled",
        event: "clustering_complete",
        runId,
        clustered: clusterResult.clustered_items,
      }));
      if (clusterResult.clustered_items > 0) {
        await logAgent(env, "veille", "info", `${clusterResult.clustered_items} article(s) source regroupé(s) en sujets`, null, runId);
      }

    } else {
      await publishDueScheduledArticles(env).catch(error=>console.error("scheduled articles",error));
      let slot = await runHourlyEditorialSlot(env);
      // Rattrapage : en retard sur la trajectoire de l'objectif, un second article (même relecture,
      // mêmes contrôles) si le premier a abouti vite. Jamais sans sujet frais disponible.
      if (slot.published > 0 && Date.now() - Date.parse(startedAt) < CATCH_UP_WINDOW_MS) {
        const targets = await getMissingEditorialTargets(env, getTodayParisDateStr(), 99).catch(() => null);
        const parisHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
        if (targets && expectedByHour(parisHour) - targets.publishedToday >= CATCH_UP_DEFICIT) {
          const second = await runHourlyEditorialSlot(env);
          slot = { ...slot, published: slot.published + second.published, notes: [...slot.notes, `rattrapage d'objectif : ${second.published ? `+1 (${second.category})` : second.source}`, ...second.notes] };
        }
      }
      try {

        await env.DB.prepare("UPDATE automation_runs SET details = ? WHERE id = ?").bind(JSON.stringify(slot).slice(0, 4000), runId).run();
      } catch { /* suivi facultatif */ }
      totalPublished = slot.published;
      await logHourlySlot(env, slot, startedAt, runId).catch(error=>console.error("journal",error));
    }
    const completedAt = new Date().toISOString();
    await env.DB.prepare(`
      UPDATE automation_runs
      SET status = 'completed',
          completed_at = ?,
          articles_published = ?, articles_discovered = ?
      WHERE id = ?
    `).bind(completedAt, totalPublished, discovered, runId).run();

    console.log(JSON.stringify({
      stage: "scheduled",
      event: "run_complete",
      runId,
      completedAt,
      published: totalPublished,
      discovered,
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected scheduled automation error";
    const completedAt = new Date().toISOString();

    console.error(JSON.stringify({
      stage: "scheduled",
      event: "run_error",
      runId,
      error: message,
      completedAt,
    }));

    recordPipelineEvent("run_failed");
    try {
      await env.DB.prepare(`
        UPDATE automation_runs
        SET status = 'failed',
            completed_at = ?,
            error_message = ?
        WHERE id = ?
      `).bind(completedAt, message.slice(0, 500), runId).run();
    } catch {
      // Don't let logging failure crash the run
    }
    const failedAgent = cron === GENERATION_CRON ? "publication" : "veille";
    await logAgent(env, failedAgent, "error", failedAgent === "veille" ? "Échec de la collecte automatique" : "Échec du créneau de publication", message, runId);

    throw error;
  }
}

/** Journal de l'agent Publication pour un créneau horaire automatique. */
async function logHourlySlot(env: Env, slot: { published: number; category: string | null; source: string; notes: string[] }, startedAt: string, runId: string) {
  if (slot.source === "already_published_this_hour") return;
  if (slot.published > 0) {
    const rows = await env.DB.prepare("SELECT title, slug, category FROM article_drafts WHERE status = 'published' AND published_at >= datetime(?) ORDER BY published_at DESC LIMIT 3")
      .bind(startedAt).all<{ title: string; slug: string; category: string }>().catch(() => ({ results: [] as Array<{ title: string; slug: string; category: string }> }));
    const published = rows.results ?? [];
    if (published.length) {
      for (const row of published) await logAgent(env, "publication", "success", `Article publié : « ${row.title} »`, `Rubrique ${row.category}${slot.source === "salvaged" ? " · brouillon rattrapé" : ""}`, `article:${row.slug}`);
    } else {
      await logAgent(env, "publication", "success", `${slot.published} article(s) publié(s)${slot.category ? ` en ${slot.category}` : ""}`, null, runId);
    }
    return;
  }
  if (slot.source === "paced") return; // Normal : le quota est étalé sur la journée.
  if (slot.source === "daily_target_reached") {
    await logAgent(env, "publication", "info", "Objectif du jour atteint : pas de nouvelle publication", null, runId);
    return;
  }
  await logAgent(env, "publication", "warning", "Aucun article publiable sur ce créneau", slot.notes.join(" · ") || null, runId);
}

async function runAutoDraft(env: Env) {
  const clusters = await env.DB.prepare(`
    SELECT c.id FROM clusters c
    LEFT JOIN article_drafts d ON d.cluster_id = c.id
    WHERE d.id IS NULL OR d.status != 'published'
    ORDER BY c.created_at DESC
    LIMIT 50
  `).all<{ id: number }>();

  const clusterIds = (clusters.results ?? []).map((r) => r.id);
  if (!clusterIds.length) {
    console.log("[autoDraft] aucun cluster a traiter");
    return;
  }

  let generated = 0;
  let failed = 0;
  for (const id of clusterIds) {
    try {
      const result = await generateDraftForCluster(env, id, { force: false });
      if (result.ok) generated++;
      else failed++;
    } catch (error) {
      failed++;
    }
  }
  console.log("[autoDraft] termine", { processed: clusterIds.length, generated, failed });
}

async function autoPublishConformantDrafts(env: Env, limit = 100, options: { category?: string; maxPublish?: number } = {}) {
  let remainingToday: number;
  let remainingByCategory: Map<string, number>;
  if (options.category) {
    // Creneau horaire : une seule categorie, quota fixe (cf. runHourlyEditorialSlot).
    remainingToday = options.maxPublish ?? 1;
    remainingByCategory = new Map([[normalizeCategorySlug(options.category), remainingToday]]);
  } else {
    const targets = await getMissingEditorialTargets(env, getTodayParisDateStr(), 2);
    remainingToday = Math.max(0, HOURLY_ARTICLES_PER_DAY - targets.publishedValidTotal);
    remainingByCategory = new Map(Object.entries(targets.categories).map(([category, entry]) => [normalizeCategorySlug(category), entry.missing]));
  }
  const drafts = await env.DB.prepare(
    `SELECT * FROM article_drafts d WHERE d.status = 'draft'
      ${options.category ? "AND LOWER(d.category) = LOWER(?)" : ""}
      AND EXISTS (SELECT 1 FROM cluster_items ci JOIN raw_items r ON r.id = ci.raw_item_id
        WHERE ci.cluster_id = d.cluster_id AND datetime(r.published_at) BETWEEN datetime('now','-24 hours') AND datetime('now'))
      ORDER BY d.created_at DESC LIMIT ?`
  ).bind(...(options.category ? [options.category] : []), Math.min(Math.max(limit, 1), 2000)).all<ClusterDraftRow>();

  let published = 0;
  let ignored = 0;
  let reviewsLeft = MAX_REVIEWS_PER_RUN;
  const ignoredReasons: Record<string, string[]> = {};

  for (const draft of (drafts.results ?? [])) {
    const category = normalizeCategorySlug(draft.category).toLowerCase();
    if (remainingToday <= 0 || (remainingByCategory.get(category) ?? 0) <= 0) continue;
    if (reviewsLeft <= 0) break; // avant la vérification des faits, payante elle aussi
    const validation = await validateDraftForPublication(env, draft);
    if (validation.ok) {
      // Chaque relecture coute un appel externe : on les borne par execution.
      reviewsLeft--;
      const review = await reviewDraftBeforePublication(env, draft);
      if (review.status !== "approved") {
        ignored++;
        const name = draft.title || draft.slug || `draft #${draft.id}`;
        (ignoredReasons[name] ??= []).push(review.status === "rejected" ? `relecture refusee : ${formatReviewNotes(review.result)}` : `relecteur indisponible : ${review.error}`);
        continue;
      }
      const update = await env.DB.prepare(
        "UPDATE article_drafts SET status = 'published', published_at = CURRENT_TIMESTAMP, publication_blocked_reason = NULL WHERE id = ? AND status <> 'published'"
      ).bind(draft.id).run();
      if (!update.meta?.changes) continue; // déjà publié par un passage concurrent
      publicationCommitted();
      published++;
      remainingToday--;
      remainingByCategory.set(category, (remainingByCategory.get(category) ?? 0) - 1);
    } else {
      ignored++;
      const name = draft.title || draft.slug || `draft #${draft.id}`;
      if (!ignoredReasons[name]) ignoredReasons[name] = [];
      ignoredReasons[name].push(validation.reason ?? "Inconnu");
      // Trace la cause sur le brouillon : sans elle, un blocage avant relecture
      // restait invisible (statut « draft », 0 refus, aucune alerte).
      await env.DB.prepare("UPDATE article_drafts SET publication_blocked_reason = ? WHERE id = ? AND status = 'draft'")
        .bind(String(validation.reason ?? "UNKNOWN").toUpperCase(), draft.id).run().catch(() => undefined);
    }
  }

  return { published, ignored, ignoredReasons };
}

async function runIngest(env: Env, source: "cron" | "http", payload?: Record<string, unknown>) {
  await enqueue(env, {
    type: "ingest_rss",
    source,
    payload,
    created_at: new Date().toISOString(),
  });
}

async function runCluster(env: Env, source: "cron" | "http", payload?: Record<string, unknown>) {
  await enqueue(env, {
    type: "cluster_raw_items",
    source,
    payload,
    created_at: new Date().toISOString(),
  });
}

async function processQueueJob(env: Env, job: QueueJob) {
  switch (job.type) {
    case "editorial_collect":
    case "editorial_write":
    case "editorial_publish":
    case "editorial_retry":
    case "editorial_sync":
    case "editorial_all": {
      if (!job.created_at || Date.now()-Date.parse(job.created_at)>3600000) throw Error("Commande expirée");
      const action = job.type.slice("editorial_".length);
      if (action === "retry") {
        await withLease(env.DB,"retry",async()=>{
          const failed = await env.DB.prepare("SELECT id,payload FROM editorial_dlq ORDER BY failed_at LIMIT 10").all<{id:string;payload:string}>();
          for (const row of failed.results) {
            const previous = normalizeQueueJob(JSON.parse(row.payload));
            if (!["ingest_rss","cluster_raw_items","salvage_draft","editorial_collect","editorial_write","editorial_publish","editorial_sync"].includes(previous.type ?? "")) continue;
            await enqueue(env, {...previous,created_at:new Date().toISOString()});
            await env.DB.prepare("DELETE FROM editorial_dlq WHERE id=?").bind(row.id).run();
          }
        });
        return;
      }
      const phases = action==="all" ? [RSS,SELECT,PUBLISH] : action==="collect" ? [RSS,SELECT] : action==="sync" ? [] : [PUBLISH];
      for (const phase of phases) {
        if ((await d1BudgetState(env.DB,{limit:positiveLimit(env.D1_EDITORIAL_ROWS,50_000_000)})).level === "critical") throw Error("Budget D1");
        if (!await withLease(env.DB,phase,()=>runScheduledAutomation(env,phase))) throw Error("Phase en cours");
      }
      await syncResilience(env,{migrate:false,lists:true});
      missionControlCache = null;
      return;
    }
    case "photo_branding": {
      const result = job.article_id !== undefined ? await brandArticle(env, Number(job.article_id)) : await runBrandingSweep(env, { limit: job.limit, chain: job.chain !== false });
      console.log(JSON.stringify({ stage: "photo_branding", ...result }));
      return;
    }
    case "social_notify": {
      await emitStudioWebhook(env, (job.level as never) ?? "ok");
      return;
    }
    case "publish_backlog": {
      await ensureEditorialMediaSchema(env);
      await backlogStep(backlogDeps(env), job);
      return;
    }
    case "illustration_sweep": {
      await resumeBacklog(env.DB, (task) => enqueue(env, task));
      console.log(JSON.stringify({ stage: "illustration_sweep", ...await illustrationSweep(env, (task) => enqueue(env, task)) }));
      return;
    }
    case "illustration_repair": {
      if (job.article_id !== undefined) await repairArticle(env, Number(job.article_id));
      return;
    }
    case "photo_retrofit":
      // Refonte du catalogue arrêtée définitivement : les messages restants sont ignorés.
      return;
    case "ingest_rss": {
      const result = await ingestActiveSources(env);
      console.log("[queue] ingest job completed", result);
      return;
    }
    case "cluster_raw_items": {
      const result = await clusterPendingRawItems(env);
      console.log("[queue] cluster job completed", result);
      return;
    }
    case "draft": {
      const clusterId = numberFromUnknown(job.cluster_id);

      if (!clusterId) {
        console.warn("[queue] draft job skipped: missing cluster_id");
        return;
      }

      const result = await generateDraftForCluster(env, clusterId, {
        force: booleanFromUnknown(job.force),
      });

      if (!result.ok) {
        console.warn("[queue] draft job completed without LLM update", {
          cluster_id: clusterId,
          message: result.message,
          quality_score: result.qualityScore ?? null,
        });
      }

      return;
    }
    case "salvage_draft": {
      if (!isEditorialPublicationHour()) return;
      await ensureIllustrationSchema(env.DB);
      const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM article_drafts WHERE publication_batch IS NULL AND status = 'published' AND published_at >= datetime('now', '-55 minutes')").first<{ n: number }>();
      if (recent?.n) return;
      const result = await salvageRecentDraft(env);
      console.log(JSON.stringify({ stage: "queue", event: "salvage_draft", ...result }));
      return;
    }
    case "llm_probe": {
      await probeFreeModels(env, 2);
      return;
    }
    case "image_backfill": {
      const articleId = job.article_id;
      const table = job.source_table === "articles" ? "articles" : "article_drafts";
      if (articleId === undefined) return;
      await ensureEditorialMediaSchema(env);
      await ensureArticlesSchema(env);
      const row = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(table === "articles" ? String(articleId) : Number(articleId)).first<Record<string, unknown>>();
      if (!row) return;
      const result = await illustrateRow(env, table, row, { requireApify: job.require_apify === true });
      console.log("[queue] image backfill completed", { table, articleId, status: result.status, provider: result.provider ?? null });
      return;
    }
    default:
      return;
  }
}

/** Recherche ou génération d'image pour une ligne lue en base. */
async function illustrateRow(env: Env, table: "articles" | "article_drafts", row: Record<string, unknown>, options: { requireApify?: boolean } = {}) {
  const { resolveAndPersistArticleImage } = await import("./media/article-image-pipeline");
  return resolveAndPersistArticleImage(env, {
    id: String(row.id ?? row.id),
    title: String(row.title ?? ""),
    category: String(row.category ?? ""),
    tags: typeof row.tags === "string" ? row.tags.split(",").map((tag) => tag.trim()).filter(Boolean) : [],
    excerpt: typeof row.excerpt === "string" ? row.excerpt : null,
    source_url: typeof row.source_url === "string" ? row.source_url : null,
    image_url: typeof row.image_url === "string" ? row.image_url : null,
    image_alt: typeof row.image_alt === "string" ? row.image_alt : null,
    featured_image_media_id: typeof row.featured_image_media_id === "string" ? row.featured_image_media_id : null,
    featured_image_locked: Number(row.featured_image_locked ?? 0),
    image_search_completed: Number(row.image_search_completed ?? 0),
    content: typeof row.content === "string" ? row.content.slice(0, 1600) : null,
    published_at: typeof row.published_at === "string" ? row.published_at : typeof row.created_at === "string" ? row.created_at : null,
  }, table, { forceSearch: true, requireApify: options.requireApify === true, purpose: "backfill" });
}

function backlogDeps(env: Env): Parameters<typeof backlogStep>[0] {
  // Budget propre au lot : celui des articles du jour reste intact.
  const funded = (state: BacklogState): Env => ({ ...env, GEMINI_BATCH_CAP: `${state.startDay}|${state.spentBefore + state.budgetUsd}` });
  const duplicateHours = (state: BacklogState) => (state.days + 3) * 24;
  const approved = async (id: number) => Boolean((await env.DB.prepare("SELECT human_approved_at FROM article_drafts WHERE id = ?").bind(id).first<{ human_approved_at: string | null }>())?.human_approved_at);
  return {
    db: env.DB,
    enqueue: (task) => enqueue(env, task),
    enabled: () => geminiIllustrationsEnabled(env),
    guard: async (draft, state) => {
      await ensureEditorialGuardColumns(env);
      if (!draft.category || !isAllowedCategory(String(draft.category))) return "invalid_category";
      if (draft.cluster_id && !(await getClusterSourceItems(env, Number(draft.cluster_id))).some((item) => item.source_name?.trim() && sourceWithin(item.published_at, state.days + 1))) return "SOURCE_DATE_OR_NAME";
      if (isDelicate(draft.title, draft.excerpt as string | null) && !(await approved(draft.id))) return "SENSITIVE_REQUIRES_HUMAN";
      return editorialGuard(env, draft as unknown as ClusterDraftRow, duplicateHours(state));
    },
    facts: async (draft, state) => {
      const hold = await publicationFactHold(funded(state), draft.id);
      if (hold) return hold === "FACT_CHECK_PENDING" ? TECHNICAL : hold;
      // Drame, justice, santé ou élection repéré à la lecture du texte entier.
      const brief = await env.DB.prepare("SELECT json_extract(brief_json, '$.sensitive') AS sensitive FROM image_briefs WHERE article_key = ? ORDER BY created_at DESC, rowid DESC LIMIT 1").bind(`draft:${draft.id}`).first<{ sensitive: number | null }>();
      if (brief?.sensitive !== 0 && !(await approved(draft.id))) return "SENSITIVE_REQUIRES_HUMAN";
      const recent = await env.DB.prepare("SELECT title FROM article_drafts WHERE status = 'published' AND id <> ? AND published_at >= datetime('now', ?) ORDER BY published_at DESC LIMIT 600").bind(draft.id, `-${duplicateHours(state)} hours`).all<{ title: string | null }>();
      const issue = await freshnessIssue(funded(state), { title: String(draft.title ?? ""), excerpt: String(draft.excerpt ?? ""), content: String(draft.content ?? "").replace(/<[^>]*>/g, " "), writtenAt: String(draft.created_at ?? "").slice(0, 10) }, (recent.results ?? []).map((row) => row.title ?? "").filter(Boolean));
      return issue === "unknown" ? TECHNICAL : issue === "duplicate" ? "DUPLICATE_RECENT" : issue === "outdated" ? "OUTDATED" : null;
    },
    review: async (draft) => (await reviewDraftBeforePublication(env, draft as unknown as ClusterDraftRow)).status,
    aiShareReached: () => aiShareReached(env),
    illustrate: (draft, state) => illustrateRow(funded(state), "article_drafts", draft),
    validate: async (draft, state) => {
      const result = await validateDraftForPublication(funded(state), draft as unknown as ClusterDraftRow, { sourceDays: state.days + 1, duplicateHours: duplicateHours(state) });
      return result.ok ? null : result.reason === "FACT_CHECK_PENDING" ? TECHNICAL : result.reason ?? "validation";
    },
    published: publicationCommitted,
  };
}

/** Source datée, ni future (une heure de tolérance) ni plus ancienne que `days`. */
function sourceWithin(publishedAt: string | null | undefined, days: number) {
  const age = Date.now() - Date.parse(publishedAt ?? "");
  return age >= -3_600_000 && age <= days * 86_400_000;
}

async function backlogHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  if (context.params.action === "stop") return await stopBacklog(context.env.DB) ? json({ ok: true }) : json({ ok: false, error: "Aucun lot en cours" }, 404);
  if (context.params.action !== "start") return json({ ok: false, error: "Action inconnue" }, 404);
  if (!geminiIllustrationsEnabled(context.env)) return json({ ok: false, error: "Générateur inactif : ajoutez le secret GEMINI_API_KEY au Worker" }, 409);
  const body = await context.request.json().catch(() => ({})) as Record<string, unknown>;
  const state = await startBacklog(context.env.DB, (task) => enqueue(context.env, task), body);
  return state ? json({ ok: true, backlog: state }, 202) : json({ ok: false, error: "Un lot est déjà en cours" }, 409);
}

async function ensureEditorialMediaSchema(env: Env) {
  if (!editorialMediaSchemaPromise) {
    editorialMediaSchemaPromise = (async () => {
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS raw_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          source_id INTEGER,
          title TEXT NOT NULL,
          url TEXT NOT NULL UNIQUE,
          description TEXT,
          category TEXT,
          language TEXT DEFAULT 'fr',
          status TEXT DEFAULT 'raw',
          published_at TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          image_url TEXT,
          image_alt TEXT,
          image_source TEXT,
          image_query TEXT,
          image_kind TEXT DEFAULT 'fallback'
        )
      `).run();

      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS article_drafts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          cluster_id INTEGER,
          title TEXT NOT NULL,
          slug TEXT NOT NULL UNIQUE,
          excerpt TEXT,
          content TEXT,
          introduction TEXT,
          sections_json TEXT,
          key_takeaways_json TEXT,
          conclusion TEXT,
          content_schema_version INTEGER NOT NULL DEFAULT 1,
          tags TEXT,
          category TEXT,
          quality_score INTEGER,
          status TEXT DEFAULT 'draft',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          published_at TEXT,
          image_url TEXT,
          image_alt TEXT,
          image_credit TEXT,
          image_source TEXT,
          image_query TEXT,
          image_prompt TEXT,
          image_kind TEXT DEFAULT 'fallback',
          content_length INTEGER DEFAULT 0,
          publication_blocked_reason TEXT
        )
      `).run();

      const rawItemColumns = await getTableColumns(env, "raw_items");
      await ensureColumn(env, "raw_items", rawItemColumns, "image_url", "TEXT");
      await ensureColumn(env, "raw_items", rawItemColumns, "image_alt", "TEXT");
      await ensureColumn(env, "raw_items", rawItemColumns, "image_source", "TEXT");
      await ensureColumn(env, "raw_items", rawItemColumns, "image_query", "TEXT");
      await ensureColumn(env, "raw_items", rawItemColumns, "image_kind", "TEXT DEFAULT 'fallback'");

      const draftColumns = await getTableColumns(env, "article_drafts");
      await ensureBrandingSchema(env.DB);
      await ensureColumn(env, "article_drafts", draftColumns, "featured_image_media_id", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "image_strategy", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "image_url", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "image_alt", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "image_credit", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "image_source", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "image_kind", "TEXT DEFAULT 'fallback'");
      await ensureColumn(env, "article_drafts", draftColumns, "image_query", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "image_prompt", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "content_length", "INTEGER DEFAULT 0");
      await ensureColumn(env, "article_drafts", draftColumns, "publication_blocked_reason", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "introduction", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "sections_json", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "key_takeaways_json", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "conclusion", "TEXT");
      await ensureColumn(env, "article_drafts", draftColumns, "content_schema_version", "INTEGER NOT NULL DEFAULT 1");

      // ============================================
      // Tables du schema etendu (migration 0006)
      // ============================================

      // categories
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS categories (
          id TEXT PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          label TEXT NOT NULL,
          description TEXT,
          is_active INTEGER NOT NULL DEFAULT 1,
          display_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT
        )
      `).run();

      await env.DB.prepare(`
        INSERT OR IGNORE INTO categories (id, slug, label, display_order) VALUES
          ${CATEGORY_REGISTRY.map((c) => `('${c.id}', '${c.slug}', '${c.label.replace(/'/g, "''")}', ${c.order})`).join(",\n          ")}
      `).run();

      // article_sources
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS article_sources (
          id TEXT PRIMARY KEY,
          article_id TEXT NOT NULL,
          source_url TEXT NOT NULL,
          normalized_url TEXT NOT NULL,
          publisher TEXT,
          source_title TEXT,
          source_excerpt TEXT,
          source_published_at TEXT,
          retrieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          reliability_score REAL,
          is_primary INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE,
          UNIQUE(article_id, normalized_url)
        )
      `).run();

      // article_images
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS article_images (
          id TEXT PRIMARY KEY,
          article_id TEXT NOT NULL,
          original_url TEXT,
          hosted_url TEXT NOT NULL,
          provider TEXT,
          license TEXT,
          attribution TEXT,
          alt_text TEXT,
          width INTEGER,
          height INTEGER,
          mime_type TEXT,
          perceptual_hash TEXT,
          relevance_score REAL,
          validation_status TEXT NOT NULL DEFAULT 'pending'
            CHECK (validation_status IN ('pending', 'approved', 'rejected')),
          rejection_reason TEXT,
          is_primary INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          validated_at TEXT,
          FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
        )
      `).run();

      // article_validation_results
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS article_validation_results (
          id TEXT PRIMARY KEY,
          article_id TEXT NOT NULL,
          validation_type TEXT NOT NULL,
          severity TEXT NOT NULL CHECK (severity IN ('warning', 'error')),
          code TEXT NOT NULL,
          message TEXT NOT NULL,
          field TEXT,
          passed INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
        )
      `).run();

      // article_pipeline_events
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS article_pipeline_events (
          id TEXT PRIMARY KEY,
          article_id TEXT,
          automation_run_id TEXT,
          event_type TEXT NOT NULL,
          previous_status TEXT,
          new_status TEXT,
          success INTEGER NOT NULL DEFAULT 1,
          error_code TEXT,
          error_message TEXT,
          duration_ms INTEGER,
          metadata_json TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE SET NULL,
          FOREIGN KEY (automation_run_id) REFERENCES automation_runs(id) ON DELETE SET NULL
        )
      `).run();

      // publishing_slots
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS publishing_slots (
          id TEXT PRIMARY KEY,
          article_id TEXT NOT NULL UNIQUE,
          scheduled_at TEXT NOT NULL,
          priority INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'pending'
            CHECK (status IN ('pending', 'processing', 'published', 'cancelled', 'failed')),
          attempt_count INTEGER NOT NULL DEFAULT 0,
          last_attempt_at TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
        )
      `).run();

      // queue_failures
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS queue_failures (
          id TEXT PRIMARY KEY,
          message_id TEXT,
          article_id TEXT,
          automation_run_id TEXT,
          queue_name TEXT NOT NULL,
          attempt_count INTEGER NOT NULL DEFAULT 0,
          payload_json TEXT,
          error_code TEXT,
          error_message TEXT,
          stack_trace TEXT,
          first_failed_at TEXT NOT NULL,
          last_failed_at TEXT NOT NULL,
          resolved_at TEXT,
          FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE SET NULL
        )
      `).run();

      // search_logs
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS search_logs (
          id TEXT PRIMARY KEY,
          query TEXT NOT NULL,
          normalized_query TEXT NOT NULL,
          result_count INTEGER NOT NULL DEFAULT 0,
          response_time_ms INTEGER,
          source TEXT NOT NULL DEFAULT 'internal',
          success INTEGER NOT NULL DEFAULT 1,
          error_code TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `).run();

      // admin_users
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS admin_users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          display_name TEXT,
          role TEXT NOT NULL DEFAULT 'editor'
            CHECK (role IN ('admin', 'editor', 'viewer')),
          is_active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          last_login_at TEXT
        )
      `).run();

      // articles_fts (recherche full-text)
      await env.DB.prepare(`
        CREATE VIRTUAL TABLE IF NOT EXISTS articles_fts USING fts5(
          article_id UNINDEXED,
          title,
          excerpt,
          content,
          tokenize = 'unicode61 remove_diacritics 2'
        )
      `).run();
    })().catch((error) => {
      editorialMediaSchemaPromise = null;
      throw error;
    });
  }

  await editorialMediaSchemaPromise;
}

/** Colonnes connues par table, mémorisées 10 min par instance (PRAGMA relu ≈ 4 500 fois/jour sinon). */
const tableColumnsCache = new Map<string, { at: number; columns: Set<string> }>();
async function getTableColumns(env: Env, table: string) {
  const cached = tableColumnsCache.get(table);
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.columns;
  try {
    const result = await env.DB.prepare(`PRAGMA table_info(${table})`).all<{ name?: string }>();
    const columns = new Set((result.results ?? []).map((row) => row.name).filter((name): name is string => Boolean(name)));
    if (columns.size) tableColumnsCache.set(table, { at: Date.now(), columns });
    return columns;
  } catch {
    return new Set<string>();
  }
}

async function ensureColumn(env: Env, table: string, columns: Set<string>, name: string, definition: string) {
  if (columns.has(name)) {
    return;
  }

  try {
    await env.DB.prepare(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`).run();
    columns.add(name);
  } catch (error) {
    console.warn("[schema] unable to add column", {
      table,
      column: name,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

let mediaLibrarySchemaPromise: Promise<void> | null = null;

const PHOTO_UPGRADES_PER_RUN = 12;
/**
 * Priorité de la recherche photo. Avant : les ~1 800 articles déjà publiés
 * passaient en premier, 6 par exécution, et les brouillons du jour (encore
 * publiables) n'étaient jamais traités. Désormais : brouillons récents, puis
 * articles publiés, puis le reste.
 */
const PHOTO_DRAFT_PRIORITY_SQL = `CASE WHEN status = 'draft' AND created_at >= datetime('now', '-48 hours') THEN 0 WHEN status = 'published' THEN 1 ELSE 2 END`;
// Articles illustrés par l'ancien repli générique, ou sans image.
// Nouveaux articles seulement (créés depuis 48 h) : les anciens articles gardent leur image,
// et la recherche d'un même article s'arrête d'elle-même après 48 h (tentatives bornées).
const PHOTO_UPGRADE_WHERE = `${PHOTO_DUE_WHERE} AND created_at >= datetime('now', '-2 days')`;

/** Met en file la recherche d'une vraie photo pour les articles publiés les plus récents encore mal illustrés. */
async function enqueuePhotoUpgrades(env: Env, limit: number) {
  for (const table of ["articles", "article_drafts"] as const) {
    const columns = await getTableColumns(env, table);
    await ensureColumn(env, table, columns, "image_strategy", "TEXT");
  }
  // One queue for both catalogues. Oldest checked first: failures are dated
  // again on every attempt so they cannot starve unchecked articles.
  const jobs = (await env.DB.prepare(`
    SELECT 'articles' AS "table", id, image_strategy, updated_at, CASE WHEN status = 'published' THEN 1 ELSE 2 END AS publication_priority FROM articles WHERE ${PHOTO_UPGRADE_WHERE}
    UNION ALL
    SELECT 'article_drafts' AS "table", id, image_strategy, updated_at, ${PHOTO_DRAFT_PRIORITY_SQL} AS publication_priority FROM article_drafts WHERE ${PHOTO_UPGRADE_WHERE} AND status <> 'published'
    ORDER BY publication_priority ASC, updated_at ASC LIMIT ?
  `).bind(limit).all<{ table: "articles" | "article_drafts"; id: string | number }>()).results ?? [];
  if (!jobs.length) return { queued: 0, remaining: 0 };
  for (const job of jobs) {
    await env.DB.prepare(`UPDATE ${job.table} SET image_strategy = 'v4-queued', image_search_completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(job.id).run();
  }
  await enqueueBatch(env, jobs.map((job) => ({ type: "image_backfill", article_id: job.id, source_table: job.table, created_at: new Date().toISOString() })));
  const remaining = await env.DB.prepare(`SELECT (SELECT COUNT(*) FROM article_drafts WHERE ${PHOTO_UPGRADE_WHERE} AND status <> 'published') + (SELECT COUNT(*) FROM articles WHERE ${PHOTO_UPGRADE_WHERE}) AS n`).first<{ n: number }>();
  return { queued: jobs.length, remaining: remaining?.n ?? 0 };
}

async function ensureDraftImageSearchColumns(env: Env) {
  await ensureEditorialMediaSchema(env);
  const columns = await getTableColumns(env, "article_drafts");
  await ensureColumn(env, "article_drafts", columns, "image_search_completed", "INTEGER NOT NULL DEFAULT 0");
  await ensureColumn(env, "article_drafts", columns, "image_search_status", "TEXT NOT NULL DEFAULT 'pending'");
  await ensureColumn(env, "article_drafts", columns, "image_search_started_at", "TEXT");
  await ensureColumn(env, "article_drafts", columns, "image_search_completed_at", "TEXT");
  await ensureColumn(env, "article_drafts", columns, "image_search_locked", "INTEGER NOT NULL DEFAULT 0");
}

async function publishDueScheduledArticles(env: Env) {
  await ensureArticlesSchema(env);
  const now = new Date().toISOString();
  const due = (await env.DB.prepare("SELECT * FROM articles WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= ? ORDER BY scheduled_at LIMIT 25")
    .bind(now).all<ArticleRow>()).results ?? [];
  for (const article of due) {
    const report = buildArticlePublicationReport({
      title: article.title,
      slug: article.slug,
      excerpt: article.excerpt,
      category: article.category,
      content: article.content,
      imageUrl: article.image_url,
      imageKind: article.image_kind,
      score: article.score,
    });
    const photoApproved = await hasPublicationPhoto(env.DB, "articles", article.id);
    const factCheckHold = await isHeldForFactCheck(env.DB, String(article.id));
    if (!report.valid || !photoApproved || factCheckHold || !article.image_alt?.trim() || !article.source_url?.trim()) {
      const reasons = [...report.reasons];
      if (!photoApproved) reasons.push("PHOTO_RIGHTS_OR_HD_UNVERIFIED");
      if (factCheckHold) reasons.push("FACT_CHECK_REQUIRED");
      if (!article.image_alt?.trim()) reasons.push("texte alternatif manquant");
      if (!article.source_url?.trim()) reasons.push("source manquante");
      await env.DB.prepare("UPDATE articles SET status = 'draft', failure_code = 'PUBLICATION_VALIDATION_FAILED', failure_message = ?, publication_blocked_reason = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'")
        .bind(reasons.join(", "), reasons.join(", "), now, article.id).run();
      console.error(JSON.stringify({ event: "scheduled_article_blocked", id: article.id, reasons }));
      continue;
    }
    await env.DB.prepare("UPDATE articles SET status = 'published', published_at = ?, scheduled_at = NULL, failure_code = NULL, failure_message = NULL, publication_blocked_reason = NULL, updated_at = ? WHERE id = ? AND status = 'scheduled'")
      .bind(now, now, article.id).run();
    console.log(JSON.stringify({ event: "scheduled_article_published", id: article.id, slug: article.slug }));
  }
}

async function ensureMediaLibrarySchema(env: Env) {
  if (!mediaLibrarySchemaPromise) {
    mediaLibrarySchemaPromise = (async () => {
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS media_assets (
        id TEXT PRIMARY KEY, type TEXT NOT NULL DEFAULT 'image', status TEXT NOT NULL DEFAULT 'active',
        original_source_url TEXT, original_source_domain TEXT, original_provider TEXT, original_result_id TEXT,
        storage_provider TEXT NOT NULL, storage_bucket TEXT, storage_key_original TEXT, storage_key_thumbnail TEXT,
        storage_key_card TEXT, storage_key_article TEXT NOT NULL, public_url_thumbnail TEXT, public_url_card TEXT,
        public_url_article TEXT NOT NULL, mime_type TEXT NOT NULL, extension TEXT NOT NULL, width INTEGER NOT NULL DEFAULT 0,
        height INTEGER NOT NULL DEFAULT 0, aspect_ratio REAL NOT NULL DEFAULT 0, size_bytes INTEGER NOT NULL DEFAULT 0,
        sha256_hash TEXT NOT NULL UNIQUE, perceptual_hash TEXT, title TEXT, alt_text TEXT NOT NULL, caption TEXT, credit TEXT,
        copyright_notice TEXT, search_query TEXT, normalized_search_query TEXT, category TEXT, keywords_json TEXT,
        entities_json TEXT, location TEXT, quality_score REAL, relevance_score REAL, rights_status TEXT NOT NULL DEFAULT 'pending_review',
        validation_status TEXT NOT NULL DEFAULT 'validated', usage_count INTEGER NOT NULL DEFAULT 0, last_used_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS article_media (
        id TEXT PRIMARY KEY, article_id TEXT NOT NULL, media_id TEXT NOT NULL, role TEXT NOT NULL,
        position INTEGER, assigned_by TEXT NOT NULL, assignment_reason TEXT, relevance_score REAL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(article_id, role)
      )`).run();
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS image_search_cache (
        id TEXT PRIMARY KEY, query TEXT NOT NULL, normalized_query TEXT NOT NULL, query_hash TEXT NOT NULL UNIQUE,
        provider TEXT NOT NULL, results_json TEXT NOT NULL, selected_media_id TEXT, request_count INTEGER NOT NULL DEFAULT 1,
        last_requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS image_api_usage (
        id TEXT PRIMARY KEY, provider TEXT NOT NULL, usage_date TEXT NOT NULL, request_count INTEGER NOT NULL DEFAULT 0,
        success_count INTEGER NOT NULL DEFAULT 0, failure_count INTEGER NOT NULL DEFAULT 0, cache_hit_count INTEGER NOT NULL DEFAULT 0,
        media_library_hit_count INTEGER NOT NULL DEFAULT 0, daily_limit INTEGER, estimated_cost REAL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(provider, usage_date)
      )`).run();
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS image_processing_locks (article_id TEXT PRIMARY KEY, locked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at TEXT NOT NULL)`).run();
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS image_search_attempts (
        id TEXT PRIMARY KEY, article_id TEXT NOT NULL UNIQUE, search_query TEXT NOT NULL,
        normalized_query TEXT, status TEXT NOT NULL DEFAULT 'reserved', credits_used INTEGER NOT NULL DEFAULT 1, request_status INTEGER, success INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
      const articleColumns = await getTableColumns(env, "articles");
      await ensureColumn(env, "articles", articleColumns, "featured_image_media_id", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "featured_image_locked", "INTEGER NOT NULL DEFAULT 0");
      await ensureColumn(env, "articles", articleColumns, "image_status", "TEXT NOT NULL DEFAULT 'pending'");
      await ensureColumn(env, "articles", articleColumns, "image_query", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "image_search_completed", "INTEGER NOT NULL DEFAULT 0");
      await ensureColumn(env, "articles", articleColumns, "featured_image_url", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "image_search_status", "TEXT NOT NULL DEFAULT 'pending'");
      await ensureColumn(env, "articles", articleColumns, "image_search_provider", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "image_search_started_at", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "image_search_completed_at", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "image_search_locked", "INTEGER NOT NULL DEFAULT 0");
      await ensureColumn(env, "articles", articleColumns, "image_source_url", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "image_source_page", "TEXT");
    })().catch((error) => { mediaLibrarySchemaPromise = null; throw error; });
  }
  await mediaLibrarySchemaPromise;
}

// ============================================
// Helpers pour le schema etendu (migration 0006)
// ============================================

function generateId(): string {
  return crypto.randomUUID();
}

function computeContentHash(content: string): string {
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

async function syncArticleFts(env: Env, articleId: string, title: string, excerpt: string, content: string) {
  try {
    await env.DB.prepare("DELETE FROM articles_fts WHERE article_id = ?").bind(articleId).run();
    await env.DB.prepare(`
      INSERT INTO articles_fts (article_id, title, excerpt, content)
      VALUES (?, ?, ?, ?)
    `).bind(articleId, title, excerpt, content).run();
  } catch (error) {
    console.warn("[fts] sync failed", {
      article_id: articleId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function removeArticleFts(env: Env, articleId: string) {
  try {
    await env.DB.prepare("DELETE FROM articles_fts WHERE article_id = ?").bind(articleId).run();
  } catch (error) {
    console.warn("[fts] remove failed", {
      article_id: articleId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function logPipelineEvent(
  env: Env,
  params: {
    article_id?: string;
    automation_run_id?: string;
    event_type: string;
    previous_status?: string;
    new_status?: string;
    success?: boolean;
    error_code?: string;
    error_message?: string;
    duration_ms?: number;
    metadata?: Record<string, unknown>;
  },
) {
  try {
    await env.DB.prepare(`
      INSERT INTO article_pipeline_events (
        id, article_id, automation_run_id, event_type,
        previous_status, new_status, success,
        error_code, error_message, duration_ms, metadata_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      generateId(),
      params.article_id ?? null,
      params.automation_run_id ?? null,
      params.event_type,
      params.previous_status ?? null,
      params.new_status ?? null,
      params.success !== false ? 1 : 0,
      params.error_code ?? null,
      params.error_message ?? null,
      params.duration_ms ?? null,
      params.metadata ? JSON.stringify(params.metadata) : null,
    ).run();
  } catch (error) {
    console.warn("[pipeline] event log failed", {
      event_type: params.event_type,
      article_id: params.article_id,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function addArticleSource(
  env: Env,
  params: {
    article_id: string;
    source_url: string;
    normalized_url: string;
    publisher?: string;
    source_title?: string;
    source_excerpt?: string;
    source_published_at?: string;
    reliability_score?: number;
    is_primary?: boolean;
  },
) {
  try {
    await env.DB.prepare(`
      INSERT OR IGNORE INTO article_sources (
        id, article_id, source_url, normalized_url,
        publisher, source_title, source_excerpt,
        source_published_at, reliability_score, is_primary
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      generateId(),
      params.article_id,
      params.source_url,
      params.normalized_url,
      params.publisher ?? null,
      params.source_title ?? null,
      params.source_excerpt ?? null,
      params.source_published_at ?? null,
      params.reliability_score ?? null,
      params.is_primary ? 1 : 0,
    ).run();
  } catch (error) {
    console.warn("[sources] add failed", {
      article_id: params.article_id,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function addArticleImage(
  env: Env,
  params: {
    article_id: string;
    original_url?: string;
    hosted_url: string;
    provider?: string;
    license?: string;
    attribution?: string;
    alt_text?: string;
    width?: number;
    height?: number;
    mime_type?: string;
    relevance_score?: number;
    is_primary?: boolean;
  },
) {
  try {
    await env.DB.prepare(`
      INSERT INTO article_images (
        id, article_id, original_url, hosted_url,
        provider, license, attribution, alt_text,
        width, height, mime_type, relevance_score, is_primary
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      generateId(),
      params.article_id,
      params.original_url ?? null,
      params.hosted_url,
      params.provider ?? null,
      params.license ?? null,
      params.attribution ?? null,
      params.alt_text ?? null,
      params.width ?? null,
      params.height ?? null,
      params.mime_type ?? null,
      params.relevance_score ?? null,
      params.is_primary ? 1 : 0,
    ).run();
  } catch (error) {
    console.warn("[images] add failed", {
      article_id: params.article_id,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function logValidationResult(
  env: Env,
  params: {
    article_id: string;
    validation_type: string;
    severity: "warning" | "error";
    code: string;
    message: string;
    field?: string;
    passed?: boolean;
  },
) {
  try {
    await env.DB.prepare(`
      INSERT INTO article_validation_results (
        id, article_id, validation_type, severity,
        code, message, field, passed
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      generateId(),
      params.article_id,
      params.validation_type,
      params.severity,
      params.code,
      params.message,
      params.field ?? null,
      params.passed ? 1 : 0,
    ).run();
  } catch (error) {
    console.warn("[validation] log failed", {
      article_id: params.article_id,
      code: params.code,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function logSearchQuery(
  env: Env,
  params: {
    query: string;
    normalized_query: string;
    result_count: number;
    response_time_ms?: number;
    source?: string;
    success?: boolean;
    error_code?: string;
  },
) {
  try {
    await env.DB.prepare(`
      INSERT INTO search_logs (
        id, query, normalized_query, result_count,
        response_time_ms, source, success, error_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      generateId(),
      params.query,
      params.normalized_query,
      params.result_count,
      params.response_time_ms ?? null,
      params.source ?? "internal",
      params.success !== false ? 1 : 0,
      params.error_code ?? null,
    ).run();
  } catch (error) {
    console.warn("[search] log failed", {
      query: params.query,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function logQueueFailure(
  env: Env,
  params: {
    message_id?: string;
    article_id?: string;
    automation_run_id?: string;
    queue_name: string;
    attempt_count?: number;
    payload?: Record<string, unknown>;
    error_code?: string;
    error_message?: string;
    stack_trace?: string;
  },
) {
  const now = new Date().toISOString();
  try {
    await env.DB.prepare(`
      INSERT INTO queue_failures (
        id, message_id, article_id, automation_run_id,
        queue_name, attempt_count, payload_json,
        error_code, error_message, stack_trace,
        first_failed_at, last_failed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      generateId(),
      params.message_id ?? null,
      params.article_id ?? null,
      params.automation_run_id ?? null,
      params.queue_name,
      params.attempt_count ?? 1,
      params.payload ? JSON.stringify(params.payload) : null,
      params.error_code ?? null,
      params.error_message ?? null,
      params.stack_trace ?? null,
      now,
      now,
    ).run();
  } catch (error) {
    console.warn("[queue] failure log failed", {
      queue_name: params.queue_name,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function ingestActiveSources(env: Env) {
  await ensureEditorialMediaSchema(env);

  await env.DB.prepare("CREATE TABLE IF NOT EXISTS rss_cursor (id INTEGER PRIMARY KEY, last_id INTEGER NOT NULL)").run();
  const cursor = await env.DB.prepare("SELECT last_id FROM rss_cursor WHERE id=1").first<{last_id:number}>();
  const page = (after: number) => env.DB.prepare(`SELECT id,name,url,category,active FROM sources
    WHERE id > ? AND COALESCE(active,1)=1 ORDER BY id LIMIT 24`).bind(after).all<SourceRow>();
  let sources = (await page(cursor?.last_id ?? 0)).results ?? [];
  if (!sources.length && cursor?.last_id) sources = (await page(0)).results ?? [];
  if (sources.length) {
    await env.DB.prepare("INSERT INTO rss_cursor VALUES(1,?) ON CONFLICT(id) DO UPDATE SET last_id=excluded.last_id").bind(sources[sources.length-1].id).run();
  } else sources = [...FALLBACK_RSS_SOURCES];
  let inserted = 0;
  const failedSourceIds: number[] = [];

  for (const source of sources) {
    if (!source.url) {
      continue;
    }

    try {
      const response = await fetch(source.url, {
        signal: AbortSignal.timeout(6000),
        headers: {
          "User-Agent": "Bobo News Worker/1.0",
          Accept: "application/rss+xml, application/atom+xml, text/xml, application/xml;q=0.9, */*;q=0.8",
        },
        redirect: "follow",
      });

      if (!response.ok) {
        throw new Error(`Feed request failed with status ${response.status}`);
      }

      const xml = await response.text();
      const items = parseFeedItems(xml).slice(0, 25);

      for (const item of items) {
        // Certains flux Google/Reuters contiennent des archives dans leur flux courant.
        // Une actualité sans date fiable ou vieille de plus de 7 jours ne doit pas
        // entrer dans le pipeline quotidien.
        if (!isFreshFeedItem(item.publishedAt)) {
          continue;
        }
        const result = await env.DB.prepare(`
        INSERT OR IGNORE INTO raw_items (
          source_id,
          title,
          url,
          description,
          category,
          language,
          status,
          published_at,
          image_url,
          image_alt,
          image_source,
          image_kind,
          created_at
        )
        VALUES (?, ?, ?, ?, ?, 'fr', 'raw', ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).bind(
        source.id,
        item.title,
        item.url,
        item.description,
        normalizeCategoryValue(source.category),
        item.publishedAt ?? null,
        item.imageUrl ?? null,
        item.imageAlt ?? item.title,
        source.name ?? null,
        item.imageUrl ? "source" : "fallback",
      ).run();

        inserted += Number(result.meta.changes ?? 0);
        recordPipelineEvent("collected", Number(result.meta.changes ?? 0));
      }
    } catch (error) {
      failedSourceIds.push(source.id);
      console.error("[ingest] source fetch failed", {
        source_id: source.id,
        source_name: source.name ?? "Unknown source",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return {
    source_count: sources.length,
    inserted,
    failed_source_ids: failedSourceIds,
  };
}

async function clusterPendingRawItems(env: Env) {
  const result = await env.DB.prepare(`
    SELECT
      raw_items.id,
      raw_items.title,
      raw_items.url,
      raw_items.description,
      raw_items.category,
      raw_items.published_at,
      raw_items.created_at
    FROM raw_items
    LEFT JOIN cluster_items ON cluster_items.raw_item_id = raw_items.id
    WHERE cluster_items.raw_item_id IS NULL
      -- Seuls les elements recents comptent : sans cette borne, toute la table
      -- (30 000 lignes) etait relue a chaque collecte.
      AND raw_items.created_at >= datetime('now', '-1 day') AND datetime(raw_items.published_at) BETWEEN datetime('now','-1 day') AND datetime('now')
    ORDER BY raw_items.created_at DESC, raw_items.id DESC
    LIMIT 250
  `).all<RawItemRow>();

  const items = result.results ?? [];
  if (!items.length) {
    return { cluster_count: 0, clustered_items: 0 };
  }

  const groups: Array<{
    category: string;
    items: RawItemRow[];
    tokens: Set<string>;
  }> = [];

  for (const item of items) {
    const title = decodeHtmlEntities(item.title ?? "").trim();
    const tokens = tokenizeForClustering(title);
    // Rubrique du flux = indication ; le contenu de l'élément décide (registre officiel).
    const sourceCategory = normalizeCategoryValue(item.category);
    const itemClass = classifyArticle({ title, excerpt: decodeHtmlEntities(String((item as { description?: string | null }).description ?? "")), hint: sourceCategory });
    const category = itemClass.review ? sourceCategory : itemClass.category;

    let bestGroup:
      | {
          group: {
            category: string;
            items: RawItemRow[];
            tokens: Set<string>;
          };
          overlap: number;
          similarity: number;
        }
      | undefined;

    for (const group of groups) {
      if (group.category !== category) {
        continue;
      }

      const overlap = countTokenOverlap(tokens, group.tokens);
      const union = new Set([...tokens, ...group.tokens]).size;
      const similarity = union > 0 ? overlap / union : 0;

      if (
        overlap >= 3
        || (overlap >= 2 && similarity >= 0.25)
        || (overlap >= 1 && tokens.length <= 4 && similarity >= 0.34)
      ) {
        if (!bestGroup || overlap > bestGroup.overlap || similarity > bestGroup.similarity) {
          bestGroup = { group, overlap, similarity };
        }
      }
    }

    if (bestGroup) {
      bestGroup.group.items.push(item);
      for (const token of tokens) {
        bestGroup.group.tokens.add(token);
      }
    } else {
      groups.push({
        category,
        items: [item],
        tokens: new Set(tokens),
      });
    }
  }

  let clusterCount = 0;
  let clusteredItems = 0;

  for (const group of groups) {
    const sortedItems = [...group.items].sort((left, right) => {
      const leftDate = Date.parse(left.published_at ?? left.created_at ?? "") || 0;
      const rightDate = Date.parse(right.published_at ?? right.created_at ?? "") || 0;
      return rightDate - leftDate;
    });

    const title = decodeHtmlEntities(sortedItems[0]?.title ?? `Cluster ${clusterCount + 1}`);
    const score = Math.min(100, 35 + group.items.length * 15 + Math.min(group.tokens.size, 7) * 2);

    const clusterInsert = await env.DB.prepare(`
      INSERT INTO clusters (main_title, category, score, item_count, status, created_at)
      VALUES (?, ?, ?, ?, 'clustered', CURRENT_TIMESTAMP)
    `).bind(
      title,
      group.category,
      score,
      group.items.length,
    ).run();

    const clusterId = Number(clusterInsert.meta.last_row_id);

    for (const item of group.items) {
      await env.DB.prepare(`
        INSERT OR IGNORE INTO cluster_items (cluster_id, raw_item_id)
        VALUES (?, ?)
      `).bind(clusterId, item.id).run();

      await env.DB.prepare(`
        UPDATE raw_items
        SET status = 'clustered'
        WHERE id = ?
      `).bind(item.id).run();
    }

    clusterCount += 1;
    clusteredItems += group.items.length;
  }

  return {
    cluster_count: clusterCount,
    clustered_items: clusteredItems,
  };
}

async function dbTest({ env }: RouteContext) {
  const result = await env.DB.prepare("SELECT 1 AS ok").first();
  return json({ ok: true, db: result });
}

async function queueTest({ env }: RouteContext) {
  await enqueue(env, { type: "queue-test", created_at: new Date().toISOString() });
  return json({ ok: true, queued: true });
}

async function rawItemsSchema({ env }: RouteContext) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS raw_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id INTEGER,
      title TEXT NOT NULL,
      url TEXT NOT NULL UNIQUE,
      description TEXT,
      category TEXT,
      language TEXT DEFAULT 'fr',
      status TEXT DEFAULT 'raw',
      published_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      image_url TEXT,
      image_alt TEXT,
      image_source TEXT,
      image_query TEXT,
      image_kind TEXT DEFAULT 'fallback'
    )
  `).run();

  return json({ ok: true, table: "raw_items" });
}

async function ingest({ request, env }: RouteContext) {
  const body = await readJson<Record<string, unknown>>(request);
  // Si appelé via HTTP par le back-office, exécuter de manière synchrone.
  const result = await ingestActiveSources(env);
  console.log("[ingest] HTTP synchronous run completed", result);
  return json({ ok: true, source_count: result.source_count, inserted: result.inserted, failed: result.failed_source_ids.length });
}

async function listRawItems({ env, url }: RouteContext) {
  const limit = limitFromUrl(url);
  const result = await env.DB.prepare("SELECT * FROM raw_items ORDER BY created_at DESC LIMIT ?").bind(limit).all();
  return json(result.results ?? []);
}

async function queueIngest({ env }: RouteContext) {
  await runIngest(env, "http");
  return json({ ok: true, queued: true });
}

async function adminPipelineIngest({ request, env }: RouteContext) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const result = await ingestActiveSources(env);
  return json({ ok: true, mode: "direct", ...result });
}

async function ingestStatus({ env }: RouteContext) {
  const rawItems = await countRows(env, "raw_items");
  return json({ ok: true, raw_items: rawItems });
}

async function clustersSchema({ env }: RouteContext) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS clusters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      main_title TEXT NOT NULL,
      category TEXT,
      score INTEGER DEFAULT 0,
      item_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'clustered',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  return json({ ok: true, table: "clusters" });
}

async function clusterItemsSchema({ env }: RouteContext) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS cluster_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cluster_id INTEGER NOT NULL,
      raw_item_id INTEGER NOT NULL
    )
  `).run();

  return json({ ok: true, table: "cluster_items" });
}

async function articleDraftsSchema({ env }: RouteContext) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS article_drafts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cluster_id INTEGER,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      excerpt TEXT,
      content TEXT,
      tags TEXT,
      category TEXT,
      quality_score INTEGER,
      status TEXT DEFAULT 'draft',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      published_at TEXT,
      image_url TEXT,
      image_alt TEXT,
      image_credit TEXT,
      image_source TEXT,
      image_query TEXT,
      image_prompt TEXT,
      image_kind TEXT DEFAULT 'fallback',
      content_length INTEGER DEFAULT 0,
      publication_blocked_reason TEXT
    )
  `).run();

  return json({ ok: true, table: "article_drafts" });
}

async function analyticsEvent({ request, env }: RouteContext) {
  await analyticsSchema(env);

  const body = await readJson<Record<string, unknown>>(request);
  const eventType = normalizeEventType(body?.eventType);

  if (!eventType) {
    return json({ ok: false, error: "eventType manquant." }, 400);
  }

  // Partage d'un article (boutons du site) : journal de l'agent Social Media.
  if (eventType === "share") {
    const share = describeShare(body?.network, body?.pagePath);
    // Plafond horaire : l'endpoint d'audience est public, le journal ne doit pas être inondé.
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM agent_logs WHERE agent = 'social' AND created_at >= ?")
      .bind(new Date(Date.now() - 3_600_000).toISOString()).first<{ n: number }>().catch(() => null);
    if ((recent?.n ?? 0) < 300) await logAgent(env, "social", "success", share.action, null, sanitizeText(body?.articleSlug, 120) ?? null);
  }

  // Les impressions et clics publicitaires vont dans ad_events : les melanger
  // aux pages vues faussait le compteur d'audience et laissait les stats pub a zero.
  if (eventType === "impression" || eventType === "click") {
    await env.DB.prepare(`
      INSERT INTO ad_events (
        event_type, slot_id, page_path, article_slug, referrer_domain,
        utm_source, utm_medium, utm_campaign, country, region, city,
        device_type, browser, session_id, visitor_id, target_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      eventType,
      sanitizeText(body?.slotId, 80) ?? "unknown",
      sanitizeText(body?.pagePath, 200) ?? null,
      sanitizeText(body?.articleSlug, 120) ?? null,
      toDomain(body?.referrer) ?? null,
      sanitizeText(body?.utmSource, 80) ?? null,
      sanitizeText(body?.utmMedium, 80) ?? null,
      sanitizeText(body?.utmCampaign, 120) ?? null,
      sanitizeText(body?.country, 80) ?? null,
      sanitizeText(body?.region, 80) ?? null,
      sanitizeText(body?.city, 80) ?? null,
      sanitizeText(body?.deviceType, 40) ?? null,
      sanitizeText(body?.browser, 40) ?? null,
      sanitizeText(body?.sessionId, 120) ?? null,
      sanitizeText(body?.visitorId, 120) ?? null,
      sanitizeUrl(body?.targetUrl) ?? null,
    ).run();

    return json({ ok: true, queued: true });
  }

  await env.DB.prepare(`
    INSERT INTO traffic_events (
      event_type,
      page_path,
      article_slug,
      category,
      referrer_domain,
      utm_source,
      utm_medium,
      utm_campaign,
      country,
      region,
      city,
      device_type,
      browser,
      session_id,
      visitor_id,
      consent_analytics,
      consent_ads
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    eventType,
    sanitizeText(body?.pagePath, 200) ?? "/",
    sanitizeText(body?.articleSlug, 120) ?? null,
    sanitizeText(body?.category, 80) ?? null,
    toDomain(body?.referrer) ?? null,
    sanitizeText(body?.utmSource, 80) ?? null,
    sanitizeText(body?.utmMedium, 80) ?? null,
    sanitizeText(body?.utmCampaign, 120) ?? null,
    sanitizeText(body?.country, 80) ?? null,
    sanitizeText(body?.region, 80) ?? null,
    sanitizeText(body?.city, 80) ?? null,
    sanitizeText(body?.deviceType, 40) ?? null,
    sanitizeText(body?.browser, 40) ?? null,
    sanitizeText(body?.sessionId, 120) ?? null,
    sanitizeText(body?.visitorId, 120) ?? null,
    booleanToInt(body?.consentAnalytics),
    booleanToInt(body?.consentAds),
  ).run();

  return json({ ok: true, queued: true });
}

async function analyticsSummary({ env, url, request }: RouteContext) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await analyticsSchema(env);

  const range = url.searchParams.get("range") ?? "7d";
  const days = rangeToDays(range);
  const since = `-${days} days`;
  // Sur 24 h, la courbe est horaire ; au-dela, journaliere.
  const bucketFormat = days <= 2 ? "%Y-%m-%d %H:00" : "%Y-%m-%d";

  const [totals, topPages, topArticles, trafficSources, geo, devices, ads, timeline] = await Promise.all([
    env.DB.prepare(`
      SELECT
        SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) AS pageViews,
        SUM(CASE WHEN event_type = 'page_view' AND (session_id IS NULL OR session_id LIKE 'anon_%') THEN 1 ELSE 0 END) AS anonymousPageViews,
        COUNT(DISTINCT session_id) AS sessions,
        COUNT(DISTINCT CASE WHEN visitor_id NOT LIKE 'anon_%' THEN visitor_id END) AS consentedVisitors,
        COUNT(DISTINCT CASE WHEN consent_analytics = 1 THEN session_id END) AS analyticsSessions,
        COUNT(DISTINCT CASE WHEN consent_ads = 1 THEN visitor_id END) AS adsVisitors
      FROM traffic_events
      WHERE created_at >= datetime('now', ?) AND event_type IN ('page_view', 'heartbeat')
    `).bind(since).first<{
      pageViews?: number;
      anonymousPageViews?: number;
      sessions?: number;
      consentedVisitors?: number;
      analyticsSessions?: number;
      adsVisitors?: number;
    }>(),
    env.DB.prepare(`
      SELECT
        traffic_events.page_path AS pagePath,
        MAX(traffic_events.article_slug) AS articleSlug,
        COUNT(*) AS views,
        (
          SELECT COUNT(*)
          FROM ad_events
          WHERE ad_events.page_path = traffic_events.page_path
            AND ad_events.event_type = 'click'
            AND ad_events.created_at >= datetime('now', ?)
        ) AS clicks
      FROM traffic_events
      WHERE traffic_events.created_at >= datetime('now', ?) AND traffic_events.event_type = 'page_view'
      GROUP BY traffic_events.page_path
      ORDER BY views DESC
      LIMIT 10
    `).bind(since, since).all(),
    env.DB.prepare(`
      SELECT traffic_events.article_slug AS articleSlug,
             COALESCE(MAX(articles.title), traffic_events.article_slug) AS title,
             COUNT(*) AS views
      FROM traffic_events
      LEFT JOIN articles ON articles.slug = traffic_events.article_slug
      WHERE traffic_events.created_at >= datetime('now', ?)
        AND traffic_events.event_type = 'page_view'
        AND traffic_events.article_slug IS NOT NULL
      GROUP BY traffic_events.article_slug
      ORDER BY views DESC
      LIMIT 10
    `).bind(since).all(),
    env.DB.prepare(`
      SELECT COALESCE(utm_source, referrer_domain, 'Direct') AS source, COUNT(*) AS visits
      FROM traffic_events
      WHERE created_at >= datetime('now', ?) AND event_type = 'page_view'
      GROUP BY source
      ORDER BY visits DESC
      LIMIT 10
    `).bind(since).all(),
    env.DB.prepare(`
      SELECT
        country,
        region,
        city,
        COUNT(DISTINCT COALESCE(session_id, 'anon-' || id)) AS sessions,
        SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) AS pageViews,
        COUNT(DISTINCT CASE WHEN created_at >= datetime('now', '-5 minutes') THEN session_id END) AS activeUsers
      FROM traffic_events
      WHERE created_at >= datetime('now', ?) AND event_type IN ('page_view', 'heartbeat')
      GROUP BY country, region, city
      ORDER BY pageViews DESC
      LIMIT 20
    `).bind(since).all(),
    env.DB.prepare(`
      SELECT device_type AS deviceType, browser,
             COUNT(DISTINCT COALESCE(session_id, 'anon-' || id)) AS sessions,
             COUNT(*) AS pageViews
      FROM traffic_events
      WHERE created_at >= datetime('now', ?) AND event_type = 'page_view'
      GROUP BY device_type, browser
      ORDER BY pageViews DESC
      LIMIT 10
    `).bind(since).all(),
    env.DB.prepare(`
      SELECT slot_id AS slotId,
             SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END) AS impressions,
             SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) AS clicks,
             CASE WHEN SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END) > 0
               THEN ROUND(100.0 * SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) / SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END), 2)
               ELSE 0 END AS ctr
      FROM ad_events
      WHERE created_at >= datetime('now', ?)
      GROUP BY slot_id
      ORDER BY impressions DESC
      LIMIT 10
    `).bind(since).all(),
    env.DB.prepare(`
      SELECT strftime(?, created_at) AS bucket,
             SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) AS pageViews,
             COUNT(DISTINCT session_id) AS sessions
      FROM traffic_events
      WHERE created_at >= datetime('now', ?) AND event_type IN ('page_view', 'heartbeat')
      GROUP BY bucket
      ORDER BY bucket ASC
    `).bind(bucketFormat, since).all(),
  ]);

  return json({
    ok: true,
    range,
    totals: {
      pageViews: totals?.pageViews ?? 0,
      anonymousPageViews: totals?.anonymousPageViews ?? 0,
      sessions: totals?.sessions ?? 0,
      consentedVisitors: totals?.consentedVisitors ?? 0,
      adImpressions: ads.results?.reduce((sum, item) => sum + Number((item as { impressions?: number }).impressions ?? 0), 0) ?? 0,
      adClicks: ads.results?.reduce((sum, item) => sum + Number((item as { clicks?: number }).clicks ?? 0), 0) ?? 0,
      ctr: calculateCtr(ads.results as Array<{ impressions?: number; clicks?: number }> | undefined),
    },
    topPages: mapResults(topPages.results),
    topArticles: mapResults(topArticles.results, "title"),
    trafficSources: mapResults(trafficSources.results, "source"),
    geo: mapResults(geo.results),
    devices: mapResults(devices.results),
    ads: mapResults(ads.results),
    timeline: mapResults(timeline.results),
    consent: {
      analytics: totals?.analyticsSessions ?? 0,
      ads: totals?.adsVisitors ?? 0,
    },
    audience: {
      ageGender: "Age et genre non collectes. Disponible plus tard via sondage volontaire.",
    },
  });
}

// Vue "en direct" : fenetre glissante de 5 minutes pour les visiteurs actifs,
// 30 minutes pour la courbe minute par minute.
/** Debut de la journee en cours a Paris, au format SQLite UTC (« AAAA-MM-JJ HH:MM:SS »). */
function parisDayStartUtcSql(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((part) => [part.type, part.value]));
  const elapsedMs = (Number(parts.hour) * 60 + Number(parts.minute)) * 60_000 + now.getUTCSeconds() * 1000 + now.getUTCMilliseconds();
  return new Date(now.getTime() - elapsedMs).toISOString().replace("T", " ").slice(0, 19);
}

async function analyticsRealtime({ env, request }: RouteContext) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await analyticsSchema(env);

  const [active, perMinute, activePages, recent, countries, sources] = await Promise.all([
    env.DB.prepare(`
      SELECT
        COUNT(DISTINCT session_id) AS identifiedVisitors,
        SUM(CASE WHEN session_id IS NULL AND event_type = 'page_view' THEN 1 ELSE 0 END) AS anonymousVisitors
      FROM traffic_events
      WHERE created_at >= datetime('now', '-5 minutes') AND event_type IN ('page_view', 'heartbeat')
    `).first<{ identifiedVisitors?: number; anonymousVisitors?: number }>(),
    env.DB.prepare(`
      SELECT strftime('%Y-%m-%dT%H:%M:00Z', created_at) AS minute, COUNT(*) AS pageViews
      FROM traffic_events
      WHERE created_at >= datetime('now', '-30 minutes') AND event_type = 'page_view'
      GROUP BY minute
      ORDER BY minute ASC
    `).all(),
    env.DB.prepare(`
      SELECT page_path AS pagePath,
             MAX(traffic_events.article_slug) AS articleSlug,
             MAX(articles.title) AS title,
             COUNT(DISTINCT COALESCE(session_id, 'anon-' || traffic_events.id)) AS visitors
      FROM traffic_events
      LEFT JOIN articles ON articles.slug = traffic_events.article_slug
      WHERE traffic_events.created_at >= datetime('now', '-5 minutes') AND event_type IN ('page_view', 'heartbeat')
      GROUP BY page_path
      ORDER BY visitors DESC
      LIMIT 10
    `).all(),
    env.DB.prepare(`
      SELECT page_path AS pagePath, country, city, device_type AS deviceType,
             referrer_domain AS referrer, strftime('%Y-%m-%dT%H:%M:%SZ', created_at) AS createdAt
      FROM traffic_events
      WHERE event_type = 'page_view' AND created_at >= datetime('now', '-30 minutes')
      ORDER BY id DESC
      LIMIT 15
    `).all(),
    env.DB.prepare(`
      SELECT COALESCE(country, '??') AS country, COUNT(DISTINCT COALESCE(session_id, 'anon-' || id)) AS visitors
      FROM traffic_events
      WHERE created_at >= datetime('now', '-30 minutes') AND event_type IN ('page_view', 'heartbeat')
      GROUP BY country
      ORDER BY visitors DESC
      LIMIT 8
    `).all(),
    env.DB.prepare(`
      SELECT COALESCE(utm_source, referrer_domain, 'Direct') AS source, COUNT(*) AS visits
      FROM traffic_events
      WHERE created_at >= datetime('now', '-30 minutes') AND event_type = 'page_view'
      GROUP BY source
      ORDER BY visits DESC
      LIMIT 8
    `).all(),
  ]);

  const series = mapResults(perMinute.results) as Array<{ minute?: string; pageViews?: number }>;

  // Journee en cours (heure de Paris) : audience et publicite.
  const dayStart = parisDayStartUtcSql();
  const [today, adsToday, adsByPlacement, adClicksRecent] = await Promise.all([
    env.DB.prepare(`
      SELECT SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) AS pageViews,
             COUNT(DISTINCT session_id) AS visitors
      FROM traffic_events WHERE created_at >= ? AND event_type IN ('page_view', 'heartbeat')
    `).bind(dayStart).first<{ pageViews?: number; visitors?: number }>(),
    env.DB.prepare(`
      SELECT SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END) AS impressions,
             SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) AS clicks,
             COUNT(DISTINCT CASE WHEN event_type = 'click' THEN COALESCE(visitor_id, session_id, 'clic-' || id) END) AS uniqueClickers
      FROM ad_events WHERE created_at >= ?
    `).bind(dayStart).first<{ impressions?: number; clicks?: number; uniqueClickers?: number }>(),
    env.DB.prepare(`
      SELECT slot_id AS placement,
             SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END) AS impressions,
             SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) AS clicks
      FROM ad_events WHERE created_at >= ? GROUP BY slot_id ORDER BY clicks DESC, impressions DESC LIMIT 10
    `).bind(dayStart).all(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM ad_events WHERE event_type = 'click' AND created_at >= datetime('now', '-30 minutes')").first<{ n?: number }>(),
  ]);
  const impressionsToday = Number(adsToday?.impressions ?? 0);
  const clicksToday = Number(adsToday?.clicks ?? 0);

  return json({
    ok: true,
    generatedAt: new Date().toISOString(),
    today: { pageViews: Number(today?.pageViews ?? 0), visitors: Number(today?.visitors ?? 0) },
    ads: {
      impressionsToday,
      clicksToday,
      uniqueClickersToday: Number(adsToday?.uniqueClickers ?? 0),
      ctrToday: impressionsToday ? Math.round((clicksToday / impressionsToday) * 1000) / 10 : 0,
      clicksLast30Min: Number(adClicksRecent?.n ?? 0),
      byPlacement: mapResults(adsByPlacement.results),
    },
    activeVisitors: Number(active?.identifiedVisitors ?? 0) + Number(active?.anonymousVisitors ?? 0),
    identifiedVisitors: Number(active?.identifiedVisitors ?? 0),
    anonymousVisitors: Number(active?.anonymousVisitors ?? 0),
    pageViewsLast30Min: series.reduce((sum, item) => sum + Number(item.pageViews ?? 0), 0),
    perMinute: series,
    activePages: mapResults(activePages.results),
    recentEvents: mapResults(recent.results),
    countries: mapResults(countries.results),
    sources: mapResults(sources.results),
  });
}

type AdSlotRow = {
  slot: string;
  label: string | null;
  partner_name: string | null;
  media_url: string | null;
  media_type: string | null;
  alt_text: string | null;
  target_url: string | null;
  active: number;
  updated_at: string | null;
};

const AD_SLOT_IDS = new Set([
  "homepage_top",
  "homepage_middle",
  "homepage_sidebar",
  "category_sidebar",
  "article_top",
  "article_middle",
  "article_bottom",
  "homepage_after_hero",
  "homepage_sidebar_2",
  "homepage_in_feed",
  "homepage_bottom",
  "category_top",
  "category_in_feed",
  "category_sidebar_2",
  "article_middle_2",
  "article_before_related",
  "actualites_top",
  "actualites_in_feed",
]);

async function listAdSlots({ env }: RouteContext) {
  // Lu à chaque page publique : le contrôle de schéma n'est lancé que si la table manque.
  const rows = await env.DB.prepare("SELECT * FROM ad_slots ORDER BY slot").all<AdSlotRow>().catch(async (error: unknown) => {
    if (!/no such table/i.test(error instanceof Error ? error.message : String(error))) throw error;
    await analyticsSchema(env);
    return env.DB.prepare("SELECT * FROM ad_slots ORDER BY slot").all<AdSlotRow>();
  });
  return json({
    ok: true,
    slots: (rows.results ?? []).map((row) => ({
      slot: row.slot,
      label: row.label ?? undefined,
      partnerName: row.partner_name ?? undefined,
      mediaUrl: row.media_url ?? undefined,
      mediaType: row.media_type ?? undefined,
      altText: row.alt_text ?? undefined,
      targetUrl: row.target_url ?? undefined,
      active: Boolean(row.active),
      updatedAt: row.updated_at ?? undefined,
    })),
  });
}

async function saveAdSlot({ request, env, params }: RouteContext) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const slot = params.slot;
  if (!AD_SLOT_IDS.has(slot)) return json({ ok: false, error: "Emplacement inconnu." }, 400);

  await analyticsSchema(env);
  const body = await readJson<Record<string, unknown>>(request);
  const targetUrl = sanitizeUrl(body?.targetUrl ?? body?.linkUrl);
  const mediaUrl = sanitizeMediaUrl(body?.mediaUrl ?? body?.imageUrl);
  const active = Boolean(body?.active);

  if (active && (!targetUrl || !mediaUrl)) {
    return json({ ok: false, error: "Un emplacement actif exige une image et un lien HTTPS." }, 400);
  }

  const mediaType = ["image", "gif", "video"].includes(String(body?.mediaType)) ? String(body?.mediaType) : "image";

  await env.DB.prepare(`
    INSERT INTO ad_slots (slot, label, partner_name, media_url, media_type, alt_text, target_url, active, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(slot) DO UPDATE SET
      label = excluded.label,
      partner_name = excluded.partner_name,
      media_url = excluded.media_url,
      media_type = excluded.media_type,
      alt_text = excluded.alt_text,
      target_url = excluded.target_url,
      active = excluded.active,
      updated_at = CURRENT_TIMESTAMP
  `).bind(
    slot,
    sanitizeText(body?.label, 120) ?? null,
    sanitizeText(body?.partnerName, 120) ?? null,
    mediaUrl ?? null,
    mediaType,
    sanitizeText(body?.altText, 200) ?? null,
    targetUrl ?? null,
    active ? 1 : 0,
  ).run();

  return json({ ok: true, changed: 1, slot });
}

const AD_MEDIA_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

async function uploadAdMedia({ request, env, params }: RouteContext) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  if (!AD_SLOT_IDS.has(params.slot)) return json({ ok: false, error: "Emplacement inconnu." }, 400);
  if (!env.MEDIA_BUCKET) return json({ ok: false, error: "Stockage media non configure." }, 503);

  const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const extension = AD_MEDIA_TYPES[contentType];
  if (!extension) return json({ ok: false, error: "Formats acceptes : JPG, PNG, WEBP ou GIF." }, 415);

  const body = await request.arrayBuffer();
  if (body.byteLength === 0 || body.byteLength > 2 * 1024 * 1024) {
    return json({ ok: false, error: "L'image doit faire entre 1 octet et 2 Mo." }, 413);
  }

  const key = `ads/${params.slot}-${Date.now().toString(36)}.${extension}`;
  await env.MEDIA_BUCKET.put(key, body, { httpMetadata: { contentType } });
  const base = (env.MEDIA_PUBLIC_URL ?? "").replace(/\/$/, "");

  return json({ ok: true, key, url: base ? `${base}/${key}` : `/media/${key}` });
}

function sanitizeMediaUrl(value: unknown) {
  const text = sanitizeText(value, 500);
  if (!text) return undefined;
  if (text.startsWith("/") && !text.startsWith("//")) return text;
  return sanitizeUrl(text);
}

async function adClick({ request, env, url }: RouteContext) {
  await analyticsSchema(env);

  const body = request.method === "POST" ? await readJson<Record<string, unknown>>(request) : undefined;
  const targetUrl = sanitizeUrl(body?.targetUrl ?? url.searchParams.get("target"));

  if (!targetUrl) {
    return json({ ok: false, error: "target manquant." }, 400);
  }

  await env.DB.prepare(`
    INSERT INTO ad_events (
      event_type,
      slot_id,
      page_path,
      article_slug,
      referrer_domain,
      utm_source,
      utm_medium,
      utm_campaign,
      country,
      region,
      city,
      device_type,
      browser,
      session_id,
      visitor_id,
      target_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    "click",
    sanitizeText(body?.slotId, 80) ?? "unknown",
    sanitizeText(body?.pagePath, 200) ?? null,
    sanitizeText(body?.articleSlug, 120) ?? null,
    toDomain(body?.referrer),
    sanitizeText(body?.utmSource, 80) ?? null,
    sanitizeText(body?.utmMedium, 80) ?? null,
    sanitizeText(body?.utmCampaign, 120) ?? null,
    sanitizeText(body?.country, 80) ?? null,
    sanitizeText(body?.region, 80) ?? null,
    sanitizeText(body?.city, 80) ?? null,
    sanitizeText(body?.deviceType, 40) ?? null,
    sanitizeText(body?.browser, 40) ?? null,
    sanitizeText(body?.sessionId, 120) ?? null,
    sanitizeText(body?.visitorId, 120) ?? null,
    targetUrl,
  ).run();

  return Response.redirect(targetUrl, 302);
}

async function analyticsSchema(env: Env) {
  if (!analyticsSchemaPromise) {
    analyticsSchemaPromise = (async () => {
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS traffic_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          event_type TEXT NOT NULL,
          page_path TEXT NOT NULL,
          article_slug TEXT,
          category TEXT,
          referrer_domain TEXT,
          utm_source TEXT,
          utm_medium TEXT,
          utm_campaign TEXT,
          country TEXT,
          region TEXT,
          city TEXT,
          device_type TEXT,
          browser TEXT,
          session_id TEXT,
          visitor_id TEXT,
          consent_analytics INTEGER DEFAULT 0,
          consent_ads INTEGER DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
      `).run();

      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS ad_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          event_type TEXT NOT NULL,
          slot_id TEXT NOT NULL,
          page_path TEXT,
          article_slug TEXT,
          referrer_domain TEXT,
          utm_source TEXT,
          utm_medium TEXT,
          utm_campaign TEXT,
          country TEXT,
          region TEXT,
          city TEXT,
          device_type TEXT,
          browser TEXT,
          session_id TEXT,
          visitor_id TEXT,
          target_url TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
      `).run();

      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS ad_slots (
          slot TEXT PRIMARY KEY,
          label TEXT,
          partner_name TEXT,
          media_url TEXT,
          media_type TEXT DEFAULT 'image',
          alt_text TEXT,
          target_url TEXT,
          active INTEGER DEFAULT 0,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
      `).run();

      const trafficColumns = await getTableColumns(env, "traffic_events");
      await ensureColumn(env, "traffic_events", trafficColumns, "consent_analytics", "INTEGER DEFAULT 0");
      await ensureColumn(env, "traffic_events", trafficColumns, "consent_ads", "INTEGER DEFAULT 0");

      const adColumns = await getTableColumns(env, "ad_events");
      await ensureColumn(env, "ad_events", adColumns, "target_url", "TEXT");

      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_traffic_events_created ON traffic_events(created_at)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_traffic_events_page ON traffic_events(page_path)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_traffic_events_type_created ON traffic_events(event_type, created_at)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_ad_events_slot_created ON ad_events(slot_id, created_at)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_ad_events_type_created ON ad_events(event_type, created_at)").run();
    })().catch((error) => {
      analyticsSchemaPromise = null;
      throw error;
    });
  }

  await analyticsSchemaPromise;
}

async function cluster({ request, env }: RouteContext) {
  // Si appelé via HTTP par le back-office, exécuter de manière synchrone.
  const result = await clusterPendingRawItems(env);
  console.log("[cluster] HTTP synchronous run completed", result);
  return json({ ok: true, cluster_count: result.cluster_count, clustered_items: result.clustered_items });
}

async function listClusters({ env, url }: RouteContext) {
  const limit = limitFromUrl(url);
  const result = await env.DB.prepare("SELECT * FROM clusters ORDER BY created_at DESC LIMIT ?").bind(limit).all();
  return json(result.results ?? []);
}

async function getCluster({ env, params }: RouteContext) {
  const clusterId = Number(params.id);
  const clusterRow = await env.DB.prepare("SELECT * FROM clusters WHERE id = ?").bind(clusterId).first();

  if (!clusterRow) {
    return json({ error: "Cluster not found" }, 404);
  }

  const items = await env.DB.prepare(`
    SELECT raw_items.*
    FROM cluster_items
    JOIN raw_items ON raw_items.id = cluster_items.raw_item_id
    WHERE cluster_items.cluster_id = ?
    ORDER BY raw_items.created_at DESC
  `).bind(clusterId).all();

  return json({ ...clusterRow, items: items.results ?? [] });
}

async function clusterStatus({ env }: RouteContext) {
  return json({ ok: true, clusters: await countRows(env, "clusters") });
}

async function queueCluster({ env }: RouteContext) {
  await runCluster(env, "http");
  return json({ ok: true, queued: true });
}

async function adminPipelineCluster({ request, env }: RouteContext) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const result = await clusterPendingRawItems(env);
  return json({ ok: true, mode: "direct", ...result });
}

async function draft({ request, env }: RouteContext) {
  const body = await readJson<Record<string, unknown>>(request);
  const requestUrl = new URL(request.url);
  const clusterId = numberFromUnknown(body.cluster_id ?? body.clusterId ?? requestUrl.searchParams.get("cluster_id"));
  const force = booleanFromUnknown(body.force ?? requestUrl.searchParams.get("force"));

  if (clusterId) {
    // Génération synchrone pour un cluster spécifique.
    const result = await generateDraftForCluster(env, clusterId, { force });
    return json({ ok: result.ok, cluster_id: clusterId, draftId: result.draftId, qualityScore: result.qualityScore, message: result.message });
  }

  // Sans cluster_id : mise en file d'attente pour tous.
  await enqueue(env, {
    type: "draft",
    created_at: new Date().toISOString(),
  } satisfies QueueJob);

  return json({
    ok: true,
    queued: true,
    message: "La regeneration des drafts a ete mise en file d'attente.",
  });
}

async function draftAll({ request, env }: RouteContext) {
  await ensureEditorialMediaSchema(env);

  const body = await readJson<{ force?: boolean }>(request);
  const force = body.force === true;

  // Récupérer tous les clusters sans draft encore généré (ou avec un draft non publié).
  const clusters = await env.DB.prepare(`
    SELECT c.id FROM clusters c
    LEFT JOIN article_drafts d ON d.cluster_id = c.id
    WHERE d.id IS NULL OR d.status != 'published'
    ORDER BY c.created_at DESC
    LIMIT 50
  `).all<{ id: number }>();

  const clusterIds = (clusters.results ?? []).map((r) => r.id);

  if (!clusterIds.length) {
    return json({ ok: true, processed: 0, generated: 0, failed: 0, message: "Aucun cluster a traiter." });
  }

  let generated = 0;
  let failed = 0;

  for (const id of clusterIds) {
    try {
      const result = await generateDraftForCluster(env, id, { force });
      if (result.ok) {
        generated++;
      } else {
        failed++;
      }
    } catch (error) {
      failed++;
      console.error("[draftAll] Error generating draft for cluster", { cluster_id: id, error: error instanceof Error ? error.message : "Unknown" });
    }
  }

  return json({ ok: true, force, processed: clusterIds.length, generated, failed });
}

async function listDrafts({ env, url }: RouteContext) {
  await ensureEditorialMediaSchema(env);
  const limit = limitFromUrl(url);
  const result = await env.DB.prepare("SELECT * FROM article_drafts ORDER BY created_at DESC LIMIT ?").bind(limit).all();
  return json(result.results ?? []);
}

async function getDraft({ env, params }: RouteContext) {
  await ensureEditorialMediaSchema(env);
  const draftId = Number(params.id);
  const result = await env.DB.prepare("SELECT * FROM article_drafts WHERE id = ?").bind(draftId).first();

  if (!result) {
    return json({ error: "Draft not found" }, 404);
  }

  return json(result);
}

async function draftStatus({ env }: RouteContext) {
  return json({ ok: true, drafts: await countRows(env, "article_drafts") });
}

async function queueDraft({ env }: RouteContext) {
  await enqueue(env, { type: "draft", created_at: new Date().toISOString() } satisfies QueueJob);
  return json({ ok: true, queued: true, message: "Le job de draft a ete mis en file d'attente." });
}

async function publish({ request, env }: RouteContext) {
  await ensureEditorialMediaSchema(env);
  const body = await readJson<{ id?: number; slug?: string }>(request);

  console.log("[Worker] Reçu payload de publication:", JSON.stringify(body));

  if (!body || (typeof body !== "object") || (!body.id && !body.slug)) {
    return json({ error: "Identifiant de publication manquant : 'id' ou 'slug' requis dans le corps de la requête." }, 400);
  }

  const draft = body.id
    ? await env.DB.prepare("SELECT * FROM article_drafts WHERE id = ?").bind(body.id).first<ClusterDraftRow>()
    : await env.DB.prepare("SELECT * FROM article_drafts WHERE slug = ?").bind(body.slug).first<ClusterDraftRow>();

  if (!draft?.id) {
    return json({ error: `Brouillon introuvable pour l'identifiant fourni : id=${body.id ?? 'non spécifié'} slug=${body.slug ?? 'non spécifié'}` }, 404);
  }

  const validation = await validateDraftForPublication(env, draft);

  if (!validation.ok) {
    await env.DB.prepare("UPDATE article_drafts SET publication_blocked_reason = ?, content_length = ? WHERE id = ?")
      .bind(validation.reason, validation.contentLength, draft.id)
      .run();
    return json({ ok: false, error: validation.reason, content_length: validation.contentLength }, 400);
  }

  const result = body.id
    ? await env.DB.prepare("UPDATE article_drafts SET status = 'published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP), publication_blocked_reason = NULL WHERE id = ?").bind(body.id).run()
    : await env.DB.prepare("UPDATE article_drafts SET status = 'published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP), publication_blocked_reason = NULL WHERE slug = ?").bind(body.slug).run();

  console.log(`[Worker] Article "${draft.title}" publié avec succès !`);

  return json({ ok: true, changed: result.meta.changes });
}

async function listPublishedArticles(context: RouteContext): Promise<Response> {
  try {
    return await readPublishedArticlesList(context);
  } catch (error) {
    if (!/no such (table|column)/i.test(error instanceof Error ? error.message : String(error))) throw error;
    await ensureEditorialMediaSchema(context.env);
    await ensureArticlesSchema(context.env);
    return readPublishedArticlesList(context);
  }
}

/**
 * Index des requetes les plus frequentes. Sans eux, chaque affichage de la
 * liste des articles relisait toute la table (3 000 lignes) et le quota
 * gratuit de D1 (5 millions de lignes lues par jour) etait depasse.
 * Cree une fois par instance ; IF NOT EXISTS ne coute rien ensuite.
 */
let performanceIndexesReady = false;
async function ensurePerformanceIndexes(env: Env) {
  if (performanceIndexesReady) return;
  const statements = [
    "CREATE TABLE IF NOT EXISTS editorial_dlq (id TEXT PRIMARY KEY, payload TEXT NOT NULL, failed_at TEXT DEFAULT CURRENT_TIMESTAMP)",
    "CREATE INDEX IF NOT EXISTS idx_auto_phase ON automation_runs(cron,status,started_at)",
    "CREATE INDEX IF NOT EXISTS idx_auto_time ON automation_runs(started_at)",
    "CREATE INDEX IF NOT EXISTS idx_drafts_status_published ON article_drafts(status, published_at)",
    "CREATE INDEX IF NOT EXISTS idx_drafts_cluster ON article_drafts(cluster_id)",
    "CREATE INDEX IF NOT EXISTS idx_drafts_status_created ON article_drafts(status, created_at)",
    "CREATE INDEX IF NOT EXISTS idx_articles_status_published ON articles(status, published_at)",
    "CREATE INDEX IF NOT EXISTS idx_raw_items_created ON raw_items(created_at)",
    "CREATE INDEX IF NOT EXISTS idx_raw_items_published ON raw_items(published_at)",
    "CREATE INDEX IF NOT EXISTS idx_cluster_items_raw ON cluster_items(raw_item_id)",
    "CREATE INDEX IF NOT EXISTS idx_cluster_items_cluster ON cluster_items(cluster_id)",
    "CREATE INDEX IF NOT EXISTS idx_clusters_created ON clusters(created_at)",
    "CREATE INDEX IF NOT EXISTS idx_media_assets_sha ON media_assets(sha256_hash)",
    // Requêtes les plus lourdes mesurées dans l'analyse D1 (lectures intégrales évitées).
    "CREATE INDEX IF NOT EXISTS idx_llm_calls_created ON llm_calls(created_at)",
    "CREATE INDEX IF NOT EXISTS idx_drafts_created ON article_drafts(created_at)",
    "CREATE INDEX IF NOT EXISTS idx_drafts_featured_media ON article_drafts(featured_image_media_id)",
    "CREATE INDEX IF NOT EXISTS idx_media_assets_source_url ON media_assets(original_source_url)",
    "CREATE INDEX IF NOT EXISTS idx_articles_created ON articles(created_at)",
    "CREATE INDEX IF NOT EXISTS idx_runs_started ON automation_runs(started_at)",
    // Purge des statistiques publicitaires bornée par la date (SEARCH au lieu de SCAN).
    "CREATE INDEX IF NOT EXISTS idx_ad_events_created ON ad_events(created_at)",
    "CREATE INDEX IF NOT EXISTS idx_drafts_status_cat_pub ON article_drafts(status, category COLLATE NOCASE, published_at)",
    "CREATE INDEX IF NOT EXISTS idx_articles_status_cat_pub ON articles(status, category COLLATE NOCASE, published_at)",
  ];
  try {
    // On ne relance que les index absents : un CREATE INDEX relit toute la table.
    const existing = new Set(((await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'index'").all<{ name: string }>()).results ?? []).map((row) => row.name));
    for (const statement of statements) {
      const name = statement.match(/EXISTS (\w+)/)?.[1];
      if (name && existing.has(name)) continue;
      await env.DB.prepare(statement).run().catch((error) => {
        // Table absente sur une base neuve : l'index sera cree au prochain passage.
        if (!/no such table/i.test(String(error))) throw error;
      });
    }
    performanceIndexesReady = true;
  } catch (error) {
    console.error(JSON.stringify({ stage: "performance_indexes", error: error instanceof Error ? error.message : String(error) }));
  }
}

// Liste publique : gardee 60 s par instance (meme requete pour tous les lecteurs).
const publishedListCache = new Map<string, { at: number; body: string }>();
function publicationCommitted() {
  recordPipelineEvent("published");
  publishedListCache.clear();
  clearPublicMemoryCache();
  missionControlCache = null;
}
const PUBLISHED_LIST_TTL_MS = 30_000;

async function readPublishedArticlesList(context: RouteContext) {
  const key = context.url.search;
  const cached = publishedListCache.get(key);
  if (cached && Date.now() - cached.at < PUBLISHED_LIST_TTL_MS) {
    return withCors(new Response(cached.body, { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-cache": "hit" } }));
  }
  const response = await readPublishedArticlesListFromDb(context);
  if (response.ok) {
    const body = await response.clone().text();
    if (publishedListCache.size > 200) publishedListCache.clear();
    publishedListCache.set(key, { at: Date.now(), body });
  }
  return response;
}

async function readPublishedArticlesListFromDb({ env, url }: RouteContext) {

  const category = url.searchParams.get("category");
  const limit = limitFromUrl(url, 50);
  const normalizedCategory = category ? normalizeCategorySlug(category) : undefined;

  if (category && !isAllowedCategory(category) && !isAllowedCategory(normalizedCategory ?? "")) {
    return json([]);
  }

  const articleParams: Array<string | number> = [];
  let articleQuery = `SELECT * FROM articles WHERE status = 'published' AND image_url IS NOT NULL AND image_url != '' AND image_kind IN (${PUBLIC_IMAGE_KIND_SQL})`;

  if (normalizedCategory) {
    articleQuery += " AND LOWER(REPLACE(REPLACE(category,'É','e'),'é','e')) = LOWER(REPLACE(REPLACE(?,'É','e'),'é','e'))";
    articleParams.push(normalizedCategory);
  }

  // published_at seul (et non COALESCE) : l'index (status, published_at) evite de lire toute la table.
  articleQuery += " ORDER BY published_at DESC LIMIT ?";
  articleParams.push(limit);

  const articleRows = (await env.DB.prepare(articleQuery).bind(...articleParams).all<ArticleRow>()).results ?? [];

  const draftParams: Array<string | number> = [];
  let draftQuery = `
    SELECT id, title, slug, excerpt, content, tags, category, quality_score, created_at, published_at, image_url, image_alt, image_credit, image_source, image_query, image_prompt, image_kind, content_length, publication_blocked_reason
    FROM article_drafts
  WHERE status = 'published' AND image_url IS NOT NULL AND image_url != '' AND image_kind IN (${PUBLIC_IMAGE_KIND_SQL})  `;

  if (normalizedCategory) {
    draftQuery += " AND LOWER(REPLACE(REPLACE(category,'É','e'),'é','e')) = LOWER(REPLACE(REPLACE(?,'É','e'),'é','e'))";
    draftParams.push(normalizedCategory);
  }

  draftQuery += " ORDER BY published_at DESC LIMIT ?";
  draftParams.push(limit);

  const draftRows = (await env.DB.prepare(draftQuery).bind(...draftParams).all<ClusterDraftRow>()).results ?? [];
  const bySlug = new Map<string, unknown>();

  for (const row of articleRows) {
    const article = mapArticleRowToPublicArticle(row);
    bySlug.set(article.slug, article);
  }

  for (const row of draftRows) {
    const article = mapDraftRowToPublicArticle(row);
    if (article.slug && !bySlug.has(article.slug)) {
      bySlug.set(article.slug, article);
    }
  }

  const articles = [...bySlug.values()]
    .sort((a, b) => getPublicArticleTime(b) - getPublicArticleTime(a))
    .slice(0, limit);

  if (url.searchParams.get("summary") === "1") {
    return json(articles.map((item) => {
      const { content, sections, introduction, conclusion, keyTakeaways, ...summary } = item as Record<string, unknown>;
      void sections; void introduction; void conclusion; void keyTakeaways;
      // Le texte est retiré pour alléger la liste : on garde sa durée de lecture
      // (≈ 200 mots par minute), sinon le site affiche « 1 min » partout.
      const words = typeof content === "string" ? content.trim().split(/\s+/).filter(Boolean).length : 0;
      return { ...summary, reading_time: Math.max(1, Math.ceil(words / 200)) };
    }));
  }

  return json(articles);
}

async function getPublishedArticleBySlug(context: RouteContext): Promise<Response> {
  // Lecture publique la plus fréquente : on évite les contrôles de schéma (des
  // dizaines de requêtes) et on ne les lance que si une table manque vraiment.
  try {
    return await readPublishedArticleBySlug(context);
  } catch (error) {
    if (!/no such (table|column)/i.test(error instanceof Error ? error.message : String(error))) throw error;
    await ensureEditorialMediaSchema(context.env);
    await ensureArticlesSchema(context.env);
    return readPublishedArticleBySlug(context);
  }
}

async function readPublishedArticleBySlug({ env, params }: RouteContext) {

      const row = await env.DB.prepare(`SELECT * FROM articles WHERE status = 'published' AND slug = ? AND image_url IS NOT NULL AND image_url != '' AND image_kind IN (${PUBLIC_IMAGE_KIND_SQL})`)
    .bind(params.slug)
    .first<ArticleRow>();

  if (row) {
    return json(mapArticleRowToPublicArticle(row));
  }

  const article = await env.DB.prepare(`
    SELECT id, cluster_id, title, slug, excerpt, content, tags, category, quality_score, created_at, published_at, image_url, image_alt, image_credit, image_source, image_query, image_prompt, image_kind, content_length, publication_blocked_reason
    FROM article_drafts
        WHERE status = 'published' AND slug = ? AND image_url IS NOT NULL AND image_url != '' AND image_kind IN (${PUBLIC_IMAGE_KIND_SQL})
  `).bind(params.slug).first<ClusterDraftRow>();

  if (article) {
    // Sources de l'article (articles RSS du regroupement) : affichees aux lecteurs.
    let sources: Array<{ title: string | null; url: string | null; source_name: string | null; published_at: string | null }> = [];
    if (article.cluster_id) {
      try {
        sources = (await env.DB.prepare(`
          SELECT r.title, r.url, s.name AS source_name, r.published_at
          FROM cluster_items ci
          JOIN raw_items r ON r.id = ci.raw_item_id
          LEFT JOIN sources s ON s.id = r.source_id
          WHERE ci.cluster_id = ?
          ORDER BY r.published_at DESC
          LIMIT 6
        `).bind(Number(article.cluster_id)).all<{ title: string | null; url: string | null; source_name: string | null; published_at: string | null }>()).results ?? [];
      } catch { /* sources facultatives */ }
    }
    return json({ ...mapDraftRowToPublicArticle(article), sources });
  }

  return json({ error: "Article not found or does not meet quality requirements (valid image required)" }, 404);
}

async function publishStatus({ env }: RouteContext) {
  const published = await env.DB.prepare("SELECT COUNT(*) AS count FROM article_drafts WHERE status = 'published'").first<{ count: number }>();
  return json({ ok: true, published: published?.count ?? 0 });
}

function getOpenRouterReviewModels(env: Env) {
  // Un modele different du redacteur en priorite, pour un regard independant.
  const review = env.OPENROUTER_REVIEW_MODEL?.trim();
  return [...new Set([review, getOpenRouterFallbackModel(env), getOpenRouterModel(env)].filter((model): model is string => Boolean(model)))];
}

type EditorialReviewOutcome =
  | { status: "approved"; result: ReviewResult; model: string }
  | { status: "rejected"; result: ReviewResult; model: string }
  | { status: "unavailable"; error: string };

/**
 * Fait relire le brouillon par un second LLM (fidelite aux sources, coherence
 * temporelle, categorie). Chaque tentative relit le contenu actuel : aucun ancien accord ne vaut validation.
 * En cas d'indisponibilite du relecteur, la publication est differee, jamais forcee.
 */
async function reviewDraftBeforePublication(
  env: Env,
  draft: { id?: number | string; cluster_id?: number | null; title?: string; excerpt?: string; content?: string; category?: string },
): Promise<EditorialReviewOutcome> {
  await ensureGenerationTrackingColumns(env);
  const draftId = Number(draft.id);

  const sources = draft.cluster_id ? await getClusterSourceItems(env, Number(draft.cluster_id)) : [];
  const reviewInput = {
    title: draft.title ?? "",
    excerpt: draft.excerpt ?? "",
    content: draft.content ?? "",
    category: draft.category ?? "",
    todayIso: getTodayParisDateStr(),
    sources: sources.map((item) => ({
      title: item.title,
      excerpt: item.excerpt ? decodeHtmlEntities(item.excerpt).slice(0, 500) : undefined,
      publishedAt: item.published_at,
      sourceName: item.source_name,
    })),
  };
  const preflightIssue = editorialPreflight(reviewInput);
  if (preflightIssue) {
    const result: ReviewResult = { approved: false, score: 0, temporalOk: false, factualOk: false, categoryOk: false,
      issues: [{ type: "coherence", severity: "blocking", detail: preflightIssue }], summary: preflightIssue };
    await env.DB.prepare("UPDATE article_drafts SET review_status = 'rejected', review_score = 0, review_notes = ?, status = CASE WHEN status = 'published' THEN status ELSE 'review_rejected' END, publication_blocked_reason = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(preflightIssue, preflightIssue, draftId).run();
    return { status: "rejected", result, model: "editorial-preflight" };
  }
  const prompt = buildReviewPrompt(reviewInput);

  let response: OpenRouterCallSuccess;
  try {
    response = await openRouterChat(env, {
      systemPrompt: REVIEW_SYSTEM_PROMPT,
      userPrompt: prompt,
      temperature: 0.1,
      maxTokens: 3_000,
      minTokensOn402: 1_200,
      timeoutMs: 90_000,
      stage: "editorial_review",
      ref: draftId,
      models: getOpenRouterReviewModels(env),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Relecteur indisponible";
    await env.DB.prepare("UPDATE article_drafts SET review_status = 'unavailable', review_notes = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(message.slice(0, 500), draftId).run();
    await logAgent(env, "redaction", "warning", `Relecture impossible : « ${draft.title ?? "sans titre"} »`, message, `draft:${draftId}`);
    return { status: "unavailable", error: message };
  }

  const result = parseReviewResponse(response.text);
  if (!result) {
    await env.DB.prepare("UPDATE article_drafts SET review_status = 'unavailable', review_notes = ?, review_model = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind("Reponse du relecteur inexploitable", response.model, draftId).run();
    return { status: "unavailable", error: "Reponse du relecteur inexploitable" };
  }

  const status: "approved" | "rejected" = result.approved ? "approved" : "rejected";
  const notes = formatReviewNotes(result);
  await env.DB.prepare(`
    UPDATE article_drafts
    SET review_status = ?, review_score = ?, review_notes = ?, review_model = ?, reviewed_at = CURRENT_TIMESTAMP,
        status = CASE WHEN ? = 'rejected' AND status <> 'published' THEN 'review_rejected' ELSE status END,
        publication_blocked_reason = CASE WHEN ? = 'rejected' THEN ? ELSE publication_blocked_reason END
    WHERE id = ?
  `).bind(status, result.score, notes, response.model, status, status, `review_rejected: ${notes}`.slice(0, 500), draftId).run();

  console.log(JSON.stringify({ stage: "editorial_review", event: "review_done", ref: draftId, model: response.model, status, score: result.score, issues: result.issues.length }));
  await logAgent(
    env,
    "redaction",
    status === "approved" ? "success" : "warning",
    `${status === "approved" ? "Relecture validée" : "Relecture refusée"} : « ${draft.title ?? "sans titre"} »`,
    status === "approved" ? `Score ${result.score}/100` : notes,
    `draft:${draftId}`,
  );
  return result.approved
    ? { status: "approved", result, model: response.model }
    : { status: "rejected", result, model: response.model };
}

async function validateDraftForPublication(env: Env, draft: ClusterDraftRow, options: { sourceDays?: number; duplicateHours?: number } = {}) {
  const contentLength = (draft.content ?? "").trim().length;

  // Absolute minimum: 5000 characters
  if (contentLength < MIN_PUBLISHED_ARTICLE_CHARACTERS) {
    return { ok: false, reason: "content_too_short", contentLength };
  }

  if (!draft.category || !isAllowedCategory(draft.category)) {
    return { ok: false, reason: "invalid_category", contentLength };
  }

  if (!draft.image_url?.trim() || !isValidImageUrl(draft.image_url)) {
    return { ok: false, reason: "missing_image", contentLength };
  }

  if (!allowedPublicImageKinds.includes(normalizeImageKindValue(draft.image_kind, true) as (typeof allowedPublicImageKinds)[number])) {
    return { ok: false, reason: "invalid_image_kind", contentLength };
  }

  // Admis : photo vérifiée, illustration IA validée, ou visuel générique maison clairement
  // identifié (repli). Droits, contrôle et mention sont vérifiés par hasPublicationPhoto.
  if (draft.id === undefined || !(await hasPublicationPhoto(env.DB, "article_drafts", draft.id))) return { ok: false, reason: "PHOTO_RIGHTS_OR_HD_UNVERIFIED", contentLength };
  if (draft.cluster_id) {
    const sources = await getClusterSourceItems(env, Number(draft.cluster_id));
    if (!sources.some(item => item.source_name?.trim() && (options.sourceDays ? sourceWithin(item.published_at, options.sourceDays) : recentSource(item.published_at)))) return { ok:false, reason:"SOURCE_DATE_OR_NAME", contentLength };
    const credit = await env.DB.prepare("SELECT image_credit FROM article_drafts WHERE id=?").bind(draft.id).first<{image_credit:string|null}>();
    if (!credit?.image_credit?.trim() || draft.image_kind === "fallback") return { ok:false, reason:"PHOTO_OR_CREDIT_REQUIRED", contentLength };
  }
  const guard = await editorialGuard(env, draft, options.duplicateHours);
  if (guard) return { ok: false, reason: guard, contentLength };
  // En dernier, car payant : les faits de la version à publier doivent avoir été vérifiés.
  const facts = await publicationFactHold(env, Number(draft.id));
  if (facts) return { ok: false, reason: facts, contentLength };
  return { ok: true, reason: undefined, contentLength };
}

async function ensureEditorialGuardColumns(env: Env) {
  await ensureColumn(env, "articles", await getTableColumns(env, "articles"), "image_strategy", "TEXT");
  const columns = await getTableColumns(env, "article_drafts");
  await ensureColumn(env, "article_drafts", columns, "image_strategy", "TEXT");
  await ensureColumn(env, "article_drafts", columns, "sensitive_topic", "INTEGER NOT NULL DEFAULT 0");
  await ensureColumn(env, "article_drafts", columns, "human_approved_at", "TEXT");
  await ensureColumn(env, "article_drafts", columns, "publication_batch", "TEXT");
}

/**
 * Garde-fous ajoutés (documentés dans le rapport, pas silencieux) :
 * sujet sensible sans validation humaine, ou doublon d'un article publié
 * dans les 72 dernières heures.
 */
async function editorialGuard(env: Env, draft: ClusterDraftRow, duplicateHours = 72): Promise<"SENSITIVE_REQUIRES_HUMAN" | "DUPLICATE_RECENT" | null> {
  await ensureEditorialGuardColumns(env);
  const title = draft.title ?? "";
  if (isSensitive(title)) {
    const row = await env.DB.prepare("SELECT human_approved_at FROM article_drafts WHERE id = ?").bind(draft.id).first<{ human_approved_at: string | null }>();
    await env.DB.prepare("UPDATE article_drafts SET sensitive_topic = 1 WHERE id = ?").bind(draft.id).run();
    if (!row?.human_approved_at) return "SENSITIVE_REQUIRES_HUMAN";
  }
  const recent = await env.DB.prepare(`SELECT title FROM article_drafts WHERE status = 'published' AND id <> ? AND published_at >= datetime('now', ?)
    UNION ALL SELECT title FROM articles WHERE status = 'published' AND published_at >= datetime('now', ?)`).bind(draft.id ?? -1, `-${duplicateHours} hours`, `-${duplicateHours} hours`).all<{ title: string }>();
  if (findDuplicate(title, (recent.results ?? []).map((row) => row.title ?? ""))) return "DUPLICATE_RECENT";
  return null;
}

async function generateDraftForCluster(
  env: Env,
  clusterId: number,
  options: { force?: boolean } = {},
): Promise<GenerateDraftResult> {
  await ensureEditorialMediaSchema(env);

  const [cluster, fetchedItems, existingDraft] = await Promise.all([
    env.DB.prepare("SELECT * FROM clusters WHERE id = ?").bind(clusterId).first<ClusterRow>(),
    getClusterSourceItems(env, clusterId),
    getExistingDraftForCluster(env, clusterId),
  ]);
  const items = fetchedItems.filter((item) => isFreshFeedItem(item.published_at));

  if (!cluster) {
    return {
      ok: false,
      message: `Cluster ${clusterId} introuvable.`,
    };
  }

  if (!items.length) {
    return {
      ok: false,
      message: `Cluster ${clusterId} sans source recente et datee.`,
    };
  }

  const bestImage = await selectBestClusterImage(items);

  if (existingDraft?.status === "published") {
    return {
      ok: false,
      message: `Le draft du cluster ${clusterId} est deja publie et ne sera pas ecrase.`,
      draftId: existingDraft.id,
      qualityScore: existingDraft.quality_score,
    };
  }

  if (existingDraft && !options.force) {
    return {
      ok: false,
      message: `Un draft existe deja pour le cluster ${clusterId}.`,
      draftId: existingDraft.id,
      qualityScore: existingDraft.quality_score,
    };
  }

  const category = normalizeCategoryValue(cluster.category ?? existingDraft?.category ?? items[0]?.category);
  const generation = await generateLlmDraft(env, {
    clusterId,
    category,
    clusterTitle: getClusterDisplayTitle(cluster) ?? decodeHtmlEntities(existingDraft?.title ?? items[0]?.title ?? `Cluster ${clusterId}`),
    items,
  });

  if (!generation.draft) {
    // Garde-fou : plus aucun draft vide n'est cree quand le LLM echoue.
    // On trace l'echec (draft existant ou log seul) et on remonte la cause exacte.
    const failureMessage = `Generation LLM impossible pour le cluster ${clusterId} [modele: ${generation.model ?? "inconnu"}, HTTP: ${generation.status ?? "n/a"}] : ${generation.failure ?? "raison inconnue"}`;

    await recordDraftGenerationFailure(env, {
      clusterId,
      existingDraftId: existingDraft?.id,
      model: generation.model,
      status: generation.status,
      failure: generation.failure ?? "raison inconnue",
    });
    await logAgent(env, "redaction", "error", "Rédaction impossible", `${generation.failure ?? "raison inconnue"} (modèle ${generation.model ?? "inconnu"})`, `cluster:${clusterId}`);

    return {
      ok: false,
      message: failureMessage,
      draftId: existingDraft?.id,
      qualityScore: existingDraft?.quality_score,
      fallbackKept: Boolean(existingDraft),
      errorStatus: generation.status,
      errorModel: generation.model,
    };
  }

  const firstSource = items.find(item => item.url);
  const firstSourceUrl = firstSource?.url;
  const firstSourceName = items.find(item => item.source_name?.trim())?.source_name?.trim();
  const enrichedMergedDraft = await enrichDraftWithResolvedImage(
    generation.draft,
    bestImage,
    env,
    category,
    firstSourceUrl,
    firstSourceName
  );
  const mergedDraft = finalizeDraftForStorage(enrichedMergedDraft, items.length);
  const qualityScore = normalizeQualityScore(mergedDraft.qualityScore ?? 70);
  // Classification centralisée sur l'article rédigé : l'agent ne choisit jamais une catégorie
  // hors registre. Confiance faible : la rubrique du sujet est conservée et l'article est
  // signalé pour validation humaine.
  const classification = classifyArticle({ title: mergedDraft.title ?? "", excerpt: mergedDraft.excerpt, content: mergedDraft.content, hint: category, overrides: await classificationOverrides(env.DB) });
  const finalCategory: CategoryId = classification.review ? category : classification.category;
  const draftId = await upsertDraft(env, {
    clusterId,
    existingDraftId: existingDraft?.id,
    category: finalCategory,
    qualityScore,
    draft: mergedDraft,
  });
  await env.DB.prepare("UPDATE article_drafts SET category = ?, subcategory = ?, category_confidence = ?, category_review = ?, category_reason = ? WHERE id = ?")
    .bind(finalCategory, finalCategory === classification.category ? classification.subcategories[0] ?? null : null, classification.confidence, classification.review ? 1 : 0, classification.reason.slice(0, 300), draftId)
    .run()
    .catch((error) => console.error("category_classification", error));

  await markDraftGenerationSuccess(env, draftId, generation.model ?? getOpenRouterModel(env));
  await logAgent(env, "redaction", "success", `Brouillon rédigé : « ${mergedDraft.title ?? "sans titre"} »`, `Rubrique ${finalCategory} · qualité ${qualityScore}/100 · ${(mergedDraft.content ?? "").trim().length} caractères`, `draft:${draftId}`);

  return {
    ok: true,
    message: `Draft regenere pour le cluster ${clusterId}.`,
    draftId,
    qualityScore,
  };
}

async function ensureGenerationTrackingColumns(env: Env) {
  const draftCols = await getTableColumns(env, "article_drafts");
  await ensureColumn(env, "article_drafts", draftCols, "failure_reason", "TEXT");
  await ensureColumn(env, "article_drafts", draftCols, "generation_provider", "TEXT");
  await ensureColumn(env, "article_drafts", draftCols, "generation_model", "TEXT");
  await ensureColumn(env, "article_drafts", draftCols, "generation_attempts", "INTEGER DEFAULT 0");
  await ensureColumn(env, "article_drafts", draftCols, "last_generation_error", "TEXT");
  // Plusieurs UPDATE (reparation, echec generation) ecrivent updated_at :
  // la colonne manquait en production et faisait crasher la reparation reelle.
  await ensureColumn(env, "article_drafts", draftCols, "updated_at", "TEXT");
  // Tracabilite des publications forcees par l'admin malgre la non-conformite.
  await ensureColumn(env, "article_drafts", draftCols, "forced_publication", "INTEGER DEFAULT 0");
  await ensureColumn(env, "article_drafts", draftCols, "forced_publication_reason", "TEXT");
  // Relecture par un second LLM avant publication automatique.
  await ensureColumn(env, "article_drafts", draftCols, "review_status", "TEXT");
  await ensureColumn(env, "article_drafts", draftCols, "review_score", "INTEGER");
  await ensureColumn(env, "article_drafts", draftCols, "review_notes", "TEXT");
  await ensureColumn(env, "article_drafts", draftCols, "review_model", "TEXT");
  await ensureColumn(env, "article_drafts", draftCols, "reviewed_at", "TEXT");

  const articleCols = await getTableColumns(env, "articles");
  await ensureColumn(env, "articles", articleCols, "updated_at", "TEXT");
  await ensureColumn(env, "articles", articleCols, "forced_publication", "INTEGER DEFAULT 0");
  await ensureColumn(env, "articles", articleCols, "forced_publication_reason", "TEXT");
}

async function recordDraftGenerationFailure(env: Env, input: {
  clusterId: number;
  existingDraftId?: number;
  model?: string;
  status?: number;
  failure: string;
}) {
  console.error(JSON.stringify({
    stage: "openrouter_generation",
    event: "generation_failed",
    ref: input.clusterId,
    draftId: input.existingDraftId ?? null,
    model: input.model ?? null,
    status: input.status ?? null,
    success: false,
    error: input.failure,
  }));

  if (!input.existingDraftId) {
    return;
  }

  try {
    await ensureGenerationTrackingColumns(env);
    await env.DB.prepare(`
      UPDATE article_drafts
      SET failure_reason = ?,
          generation_provider = 'openrouter',
          generation_model = ?,
          generation_attempts = COALESCE(generation_attempts, 0) + 1,
          last_generation_error = ?,
          status = CASE WHEN status = 'published' THEN status ELSE 'repair_needed' END,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      `openrouter_${input.status ?? "error"}`,
      input.model ?? null,
      input.failure.slice(0, 500),
      input.existingDraftId,
    ).run();
  } catch (error) {
    console.error("[draft] unable to record generation failure", {
      draft_id: input.existingDraftId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function markDraftGenerationSuccess(env: Env, draftId: number, model: string) {
  try {
    await ensureGenerationTrackingColumns(env);
    await env.DB.prepare(`
      UPDATE article_drafts
      SET failure_reason = NULL,
          generation_provider = 'openrouter',
          generation_model = ?,
          generation_attempts = COALESCE(generation_attempts, 0) + 1,
          last_generation_error = NULL
      WHERE id = ?
    `).bind(model, draftId).run();
  } catch (error) {
    console.error("[draft] unable to record generation success", {
      draft_id: draftId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function getClusterSourceItems(env: Env, clusterId: number) {
  const result = await env.DB.prepare(`
    SELECT
      raw_items.id AS raw_item_id,
      raw_items.title,
      raw_items.url,
      raw_items.description AS excerpt,
      raw_items.category,
      raw_items.published_at,
      sources.name AS source_name,
      raw_items.image_url,
      raw_items.image_alt,
      raw_items.image_source,
      raw_items.image_kind
    FROM cluster_items
    JOIN raw_items ON raw_items.id = cluster_items.raw_item_id
    LEFT JOIN sources ON sources.id = raw_items.source_id
    WHERE cluster_items.cluster_id = ?
    ORDER BY COALESCE(raw_items.published_at, raw_items.created_at) DESC, raw_items.id DESC
  `).bind(clusterId).all<ClusterSourceRow>();

  return (result.results ?? []).map((item) => ({
    ...item,
    title: decodeHtmlEntities(item.title ?? ""),
    excerpt: decodeHtmlEntities(item.excerpt ?? ""),
    source_name: decodeHtmlEntities(item.source_name ?? ""),
    image_alt: decodeHtmlEntities(item.image_alt ?? ""),
    image_source: decodeHtmlEntities(item.image_source ?? ""),
  }));
}

async function getExistingDraftForCluster(env: Env, clusterId: number) {
  try {
    return await env.DB.prepare("SELECT * FROM article_drafts WHERE cluster_id = ? ORDER BY id DESC LIMIT 1").bind(clusterId).first<ClusterDraftRow>();
  } catch (error) {
    console.error("[draft] existing draft lookup failed", {
      cluster_id: clusterId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    return undefined;
  }
}

type LlmDraftResult = {
  draft: GeneratedDraftPayload | null;
  model?: string;
  status?: number;
  durationMs?: number;
  failure?: string;
};

async function generateLlmDraft(
  env: Env,
  input: {
    clusterId: number;
    category: string;
    clusterTitle: string;
    items: ClusterSourceRow[];
  },
): Promise<LlmDraftResult> {
  try {
    const result = await openRouterChat(env, {
      systemPrompt: `${STRICT_DRAFT_SYSTEM_PROMPT}\n\n${STRUCTURED_CONTENT_SYSTEM_PROMPT}`,
      userPrompt: buildDraftPrompt(input),
      temperature: 0.5,
      // 1 400 tokens tronquaient le JSON (articles de 900-1 800 caracteres,
      // « JSON invalide ») : plus aucun article n'etait publiable depuis le
      // 1er octobre. Un article de 5 000-14 000 caracteres en JSON demande
      // 3 000 a 6 000 tokens. Si le credit refuse cette reservation (HTTP 402),
      // openRouterChat retente avec une reservation plus petite.
      maxTokens: 8_000,
      minTokensOn402: 3_500,
      // Les modeles gratuits sont lents : 150 s coupaient la reponse en cours.
      timeoutMs: 210_000,
      stage: "openrouter_generation",
      ref: input.clusterId,
    });

    const draft = parseGeneratedDraft(result.text, input.clusterId);

    if (!draft) {
      return {
        draft: null,
        model: result.model,
        status: result.status,
        durationMs: result.durationMs,
        failure: "Reponse LLM non exploitable (JSON invalide ou champs manquants)",
      };
    }

    console.log(JSON.stringify({
      stage: "openrouter_generation",
      event: "draft_parsed",
      ref: input.clusterId,
      model: result.model,
      status: result.status,
      durationMs: result.durationMs,
      contentLength: draft.content.trim().length,
      qualityScore: draft.qualityScore ?? null,
      success: true,
    }));

    return { draft, model: result.model, status: result.status, durationMs: result.durationMs };
  } catch (error) {
    if (error instanceof OpenRouterError) {
      return { draft: null, model: error.model, status: error.status, failure: error.message };
    }

    return {
      draft: null,
      failure: error instanceof Error ? error.message : "Erreur inconnue",
    };
  }
}

/** Ajoute une section au JSON structure de l'article (pour que le complement soit affiche). */
// Le complement prolonge la derniere section : pas d'intertitre de plan
// (« Contexte et perspectives ») ajoute artificiellement.
function appendSectionToJson(sectionsJson: string | null | undefined, heading: string, content: string) {
  if (!content) return sectionsJson ?? null;
  try {
    const sections = sectionsJson ? (JSON.parse(sectionsJson) as unknown) : [];
    if (!Array.isArray(sections)) return sectionsJson ?? null;
    const last = sections[sections.length - 1] as { heading?: unknown; content?: unknown } | undefined;
    if (last && typeof last.content === "string") {
      return JSON.stringify([...sections.slice(0, -1), { ...last, content: `${last.content.trim()}\n\n${content}` }]);
    }
    return JSON.stringify([...sections, { heading, content }]);
  } catch {
    return sectionsJson ?? null;
  }
}

async function enrichDraftContent(env: Env, draft: ClusterDraftRow): Promise<{ ok: boolean; content?: string; qualityScore?: number; error?: string }> {
  const currentLength = (draft.content ?? "").trim().length;
  if (currentLength >= MIN_PUBLISHED_ARTICLE_CHARACTERS) return { ok: true, content: draft.content, qualityScore: draft.quality_score ?? 70 };

  try {
    const result = await openRouterChat(env, {
      systemPrompt: "Tu es journaliste a Bobo News. Tu prolonges un article de presse sans repeter le debut, dans le meme ton : precis, sobre, agreable a lire. Chaque paragraphe apporte une information nouvelle (precedent, explication d'un mecanisme, consequence concrete) ; aucun remplissage. N'invente jamais de fait, de chiffre, de date, de nom ni de citation. Ne cite et ne nomme jamais un autre media. Respecte la chronologie : ne presente pas un evenement passe comme a venir. Texte en paragraphes, sans titre, sans intertitre ni Markdown. Tournures interdites : « En conclusion », « En somme », « En resume », « Il est important de noter », « Il convient de souligner », « Force est de constater », « joue un role crucial », « reste a voir », les questions rhetoriques.",
      userPrompt: `Date du jour : ${longFrenchDate(getTodayParisDateStr())}. Tes connaissances generales peuvent etre perimees : n'affirme jamais qui occupe actuellement une fonction (president, ministre...) si l'article ne le dit pas deja.\n\nComplete cet article pour qu'il atteigne au moins ${MIN_PUBLISHED_ARTICLE_CHARACTERS} caracteres.\n\nTitre: ${draft.title}\n\nArticle actuel (${currentLength} caracteres):\n${draft.content}\n\nRetourne uniquement la suite de l'article (pas le debut), en texte brut, sans JSON.`,
      temperature: 0.5,
      maxTokens: 6_000,
      // Les modeles gratuits mettent souvent plus d'une minute a repondre.
      timeoutMs: 150_000,
      stage: "openrouter_enrich",
      ref: draft.id,
    });

    const extra = result.text;
    if (!extra || extra.trim().length < 200) return { ok: false, error: "Complement trop court" };

    const newContent = (draft.content ?? "") + "\n\n" + extra.trim();
    const newLength = newContent.trim().length;
    return { ok: true, content: newContent, qualityScore: newLength >= MIN_PUBLISHED_ARTICLE_CHARACTERS ? 70 : 45 };
  } catch (error) {
    if (isOpenRouterOutage(error)) {
      throw error;
    }
    return { ok: false, error: error instanceof Error ? error.message : "Erreur inconnue" };
  }
}

function buildDraftPrompt(input: { clusterId: number; category: string; clusterTitle: string; items: ClusterSourceRow[] }) {
  const itemsText = input.items
    .slice(0, 8)
    .map((item, index) => {
      const excerpt = item.excerpt ? `Extrait : ${item.excerpt}` : "Extrait : non fourni";
      const url = item.url ? `URL : ${item.url}` : "URL : non fournie";
      const source = item.source_name ? `Source : ${item.source_name}\n` : "";
      return `${index + 1}. Titre : ${item.title}\n${source}${excerpt}\n${url}`;
    })
    .join("\n\n");

  return `Date du jour : ${longFrenchDate(getTodayParisDateStr())} (heure de Paris)
Cluster ID : ${input.clusterId}
Categorie : ${input.category}
Titre de travail : ${input.clusterTitle}

ATTENTION, connaissances datees : tes connaissances generales peuvent etre perimees.
- N'affirme JAMAIS qui occupe actuellement une fonction (president, premier ministre, ministre,
  entraineur, PDG...) sauf si les articles du cluster ci-dessous le disent explicitement.
- Ne date aucun evenement par deduction : utilise uniquement les dates presentes dans les sources.
- En cas de doute, formule sans nommer le titulaire actuel (« le gouvernement americain »).

Consignes editoriales :
- article de presse complet : titre, chapo (excerpt), attaque (introduction), 4 a 6 sections, chute (conclusion)
- au moins 5 000 caracteres de texte au total (introduction + sections + conclusion), cible 6 000 a 9 000
- chaque section : un intertitre court et propre au sujet, puis 2 ou 3 paragraphes developpes
- aucun intertitre generique (Contexte, Faits principaux, Enjeux, Conclusion, A retenir...)
- le texte n'est QUE dans introduction, sections et conclusion (pas de champ "content")
- attribue les informations a leurs sources (nom du media ou de l'institution d'origine)
- si le sujet est sportif et semble termine, privilegie un angle bilan ou analyse
- n'invente jamais de score, de citation ni de temoignage
- si les informations sont vraiment insuffisantes pour 5000 caracteres sans inventer, quality_score=45

Articles du cluster :
${itemsText}

Retourne uniquement un JSON valide de la forme :
{
  "title": "titre propre",
  "excerpt": "2 phrases maximum",
  "introduction": "introduction courte et autonome",
  "sections": [{"heading": "intertitre court propre au sujet", "content": "2 ou 3 paragraphes developpes"}, {"heading": "autre intertitre propre au sujet", "content": "2 ou 3 paragraphes developpes"}],
  "keyTakeaways": ["point complet 1", "point complet 2", "point complet 3"],
  "conclusion": "conclusion ou null",
  "tags": ["tag1", "tag2", "tag3"],
  "image_query": "requete image concise et exploitable",
  "image_prompt": "prompt image editorial sans texte, sans logo, sans watermark",
  "image_alt": "alt descriptif court",
  "quality_score": 70
}`;
}
function parseGeneratedDraft(content: string, clusterId: number): GeneratedDraftPayload | null {
  const jsonBlock = extractJsonObject(content);
  if (!jsonBlock) {
    console.error("[draft] generated content is not valid JSON", { cluster_id: clusterId });
    return null;
  }

  try {
    const parsed = JSON.parse(jsonBlock) as Record<string, unknown>;
    const normalized = normalizeStructuredArticleResponse(content, {
      title: normalizeDraftText(parsed.title),
      excerpt: normalizeDraftText(parsed.excerpt),
      content: normalizeDraftContent(parsed.content),
    });
    if (!normalized) {
      console.error("[draft] structured content validation failed", { cluster_id: clusterId });
      return null;
    }

    const qualityScore = normalizeQualityScore(parsed.quality_score);
    const imageAlt = normalizeDraftText(parsed.image_alt);
    const imageSource = normalizeDraftText(parsed.image_source);
    const contentLength = normalized.content.length;
    const publicationBlockedReason = getDraftBlockedReason({ contentLength, qualityScore, sourceCount: undefined, imageUrl: undefined, imageAlt, imageKind: imageSource ? "source" : undefined });

    return {
      title: normalized.data.title,
      excerpt: normalized.data.excerpt,
      content: normalized.content,
      introduction: normalized.data.introduction,
      sections: normalized.data.sections,
      keyTakeaways: normalized.data.keyTakeaways,
      conclusion: normalized.data.conclusion,
      sectionsJson: normalized.sectionsJson,
      tags: normalizeDraftTags(parsed.tags),
      imageQuery: normalizeDraftText(parsed.image_query) || undefined,
      imagePrompt: normalizeDraftText(parsed.image_prompt) || undefined,
      imageAlt: imageAlt || undefined,
      imageCredit: normalizeDraftText(parsed.image_credit) || undefined,
      imageSource: imageSource || undefined,
      imageKind: imageSource ? "source" : undefined,
      qualityScore: publicationBlockedReason ? 45 : qualityScore ?? 70,
      contentLength,
      publicationBlockedReason,
    };
  } catch (error) {
    console.error("[draft] structured JSON parse failed", { cluster_id: clusterId, error: error instanceof Error ? error.message : "Unknown error" });
    return null;
  }
}

function finalizeDraftForStorage(draft: GeneratedDraftPayload, sourceCount: number): GeneratedDraftPayload {
  const contentLength = draft.content.trim().length;
  const publicationBlockedReason = getDraftBlockedReason({
    contentLength,
    qualityScore: draft.qualityScore,
    sourceCount,
    imageUrl: draft.imageUrl,
    imageAlt: draft.imageAlt,
    imageKind: draft.imageKind,
  });

  return {
    ...draft,
    contentLength,
    publicationBlockedReason,
    qualityScore: publicationBlockedReason ? 45 : normalizeQualityScore(draft.qualityScore ?? 70),
  };
}

function getDraftBlockedReason(input: {
  contentLength: number;
  qualityScore?: number;
  sourceCount?: number;
  imageUrl?: string;
  imageAlt?: string;
  imageKind?: string;
}) {
  if (input.contentLength < MIN_PUBLISHED_ARTICLE_CHARACTERS) {
    return `Article trop court : ${input.contentLength} caracteres. Minimum requis : 10 000 caracteres.`;
  }

  if ((input.qualityScore ?? 70) < 70 || input.qualityScore === 45) {
    return "Ce draft n'est pas publiable : il s'agit d'un fallback ou d'un contenu editorial insuffisant.";
  }

  if (typeof input.sourceCount === "number" && input.sourceCount < 1) {
    return "Sources absentes : publication bloquee.";
  }

  if (input.imageUrl !== undefined && (!isValidImageUrl(input.imageUrl) || !input.imageAlt?.trim() || input.imageKind === "fallback")) {
    return "Image article absente, fallback ou alt manquant : publication bloquee.";
  }

  return undefined;
}

async function selectBestClusterImage(_items: ClusterSourceRow[]): Promise<Record<string, unknown>> {
  // Politique editoriale : on ne reprend plus l'image RSS d'un media concurrent.
  // L'image est cherchee dans les archives libres (Wikimedia Commons, Openverse)
  // puis sur le web hors sites de presse, par article-image-pipeline.
  return {};
}

async function enrichDraftWithResolvedImage(
  draft: GeneratedDraftPayload,
  bestImage: Record<string, any>,
  env: Env,
  category: string,
  sourceUrl?: string,
  sourceName?: string
): Promise<GeneratedDraftPayload> {
  if (bestImage && bestImage.imageUrl) {
    return { ...draft, ...bestImage };
  }

  try {
    const { resolveBestArticleImage } = await import("./media/image-resolver");
    const resolution = await resolveBestArticleImage({
      title: draft.title,
      category,
      tags: draft.tags,
      sourceUrl,
      sourceName,
      excerpt: draft.excerpt,
    }, env);

    if (resolution.imageUrl) {
      return {
        ...draft,
        imageUrl: resolution.imageUrl,
        imageAlt: resolution.imageAlt,
        imageCredit: resolution.imageCredit ?? undefined,
        imageSource: resolution.imageSource ?? undefined,
        imageKind: resolution.imageKind,
      };
    }
  } catch (error) {
    console.error("[enrichDraft] resolution failed", error);
  }

  return { ...draft, ...bestImage };
}

function isValidImageUrl(value?: string) {
  if (!value) {
    return false;
  }

  const trimmed = value.trim();

  // Accepter les chemins root-relative (/images/...) en plus des URLs https.
  const isRootRelative = trimmed.startsWith("/") && !trimmed.startsWith("//");

  if (!isRootRelative) {
    // https uniquement (pas de mixed-content ni de domaine non securise).
    if (!/^https:\/\//i.test(trimmed)) {
      return false;
    }

    // Vérifier que le domaine est autorisé
    if (!isImageDomainAllowed(trimmed)) {
      return false;
    }
  }

  // On ecarte les pixels de tracking, spacers et logos.
  if (/(pixel|tracking|spacer|blank|logo|favicon|sprite)(\b|[_-])/i.test(trimmed)) {
    return false;
  }

  // Extension image explicite : on garde.
  if (/\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i.test(trimmed)) {
    return true;
  }

  // Seul SVG accepté : le visuel éditorial généré par le site lui-même.
  if (/\/media\/articles\/[^/]+\/editorial-[0-9a-f]{16}\.svg$/i.test(trimmed)) {
    return true;
  }

  // Extension clairement non-image : on rejette.
  if (/\.(html?|php|aspx?|jsp|js|css|json|xml|svg|mp4|webm|pdf)(\?.*)?$/i.test(trimmed)) {
    return false;
  }

  // Chemins root-relative sans extension reconnue : accepter.
  if (isRootRelative) {
    return true;
  }

  // Sinon (endpoint CDN sans extension type .../image/1234) on accepte :
  // le front dispose d'un fallback onError si l'URL casse.
  return true;
}

function normalizeImageKindValue(value?: string | null, hasImage = false) {
    const normalized = value?.trim().toLowerCase();

    if (!normalized) {
          return hasImage ? "source" : "fallback";
    }

    if (normalized === "rss") {
          return "source";
    }

    if (normalized === "manual" || normalized === "licensed") {
          return hasImage ? "specific" : "fallback";
    }

    if (allowedPublicImageKinds.includes(normalized as (typeof allowedPublicImageKinds)[number])) {
          return normalized;
    }

    if (["specific", "source", "stock", "generated", "fallback"].includes(normalized)) {
          return normalized;
    }

    return hasImage ? "source" : "fallback";
}

function normalizeQualityScore(value?: unknown) {
  const score = typeof value === "number" ? value : Number(value);

  if (!Number.isFinite(score)) {
    return 70;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

function normalizeEventType(value?: unknown) {
  const type = typeof value === "string" ? value.trim() : "";

  if (["page_view", "session_start", "heartbeat", "impression", "click", "consent", "share"].includes(type)) {
    return type;
  }

  return undefined;
}

function sanitizeText(value: unknown, maxLength = 120) {
  if (typeof value !== "string") {
    return undefined;
  }

  const text = decodeHtmlEntities(value).replace(/\s+/g, " ").trim();

  return text ? text.slice(0, maxLength) : undefined;
}

function sanitizeUrl(value: unknown) {
  const text = sanitizeText(value, 500);

  if (!text) {
    return undefined;
  }

  try {
    const url = new URL(text);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function toDomain(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return undefined;
  }

  try {
    const url = new URL(value);
    return url.hostname;
  } catch {
    return sanitizeText(value, 120);
  }
}

function booleanToInt(value: unknown) {
  return value ? 1 : 0;
}

function rangeToDays(range: string) {
  const match = /^(\d+)([dh])$/i.exec(range.trim());

  if (!match) {
    return 7;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  if (!Number.isFinite(amount) || amount < 1) {
    return 7;
  }

  return unit === "d" ? amount : Math.max(1, Math.ceil(amount / 24));
}

function calculateCtr(items?: Array<{ impressions?: number; clicks?: number }>) {
  const totals = (items ?? []).reduce<{ impressions: number; clicks: number }>(
    (accumulator, item) => {
      accumulator.impressions += Number(item.impressions ?? 0);
      accumulator.clicks += Number(item.clicks ?? 0);
      return accumulator;
    },
    { impressions: 0, clicks: 0 },
  );

  if (!totals.impressions) {
    return 0;
  }

  return Number(((totals.clicks / totals.impressions) * 100).toFixed(2));
}

function mapResults<T extends Record<string, unknown>>(rows?: T[], labelKey?: string) {
  return (rows ?? []).map((row) => {
    const record = { ...row } as Record<string, unknown>;

    if (labelKey && !record[labelKey]) {
      const altKey = Object.keys(record).find((key) => key !== "views" && key !== "clicks" && key !== "ctr" && record[key]);
      if (altKey) {
        record[labelKey] = record[altKey];
      }
    }

    return record;
  });
}

async function upsertDraft(
  env: Env,
  input: {
    clusterId: number;
    existingDraftId?: number;
    category: string;
    qualityScore: number;
    draft: GeneratedDraftPayload;
  },
) {
  // Garde-fou absolu : aucun draft sans titre ou sans contenu ne doit etre sauvegarde.
  if (!input.draft.title?.trim() || !input.draft.content?.trim()) {
    throw new Error(`Refus de sauvegarde du draft (cluster ${input.clusterId}) : titre ou contenu vide.`);
  }

  const slug = createDraftSlug(input.draft.title, input.clusterId);
  const tags = input.draft.tags.join(",");
  const normalizedDraftImageKind = normalizeImageKindValue(input.draft.imageKind, Boolean(input.draft.imageUrl));

  if (input.existingDraftId) {
    await env.DB.prepare(`
      UPDATE article_drafts
      SET cluster_id = ?, title = ?, slug = ?, excerpt = ?, content = ?, tags = ?, category = ?, quality_score = ?, status = 'draft', image_url = ?, image_alt = ?, image_credit = ?, image_source = ?, image_query = ?, image_prompt = ?, image_kind = ?, content_length = ?, publication_blocked_reason = ?
      WHERE id = ?
    `).bind(
      input.clusterId,
      input.draft.title,
      slug,
      input.draft.excerpt,
      input.draft.content,
      tags,
      input.category,
      input.qualityScore,
      input.draft.imageUrl ?? null,
      input.draft.imageAlt ?? null,
      input.draft.imageCredit ?? null,
      input.draft.imageSource ?? null,
      input.draft.imageQuery ?? null,
      input.draft.imagePrompt ?? null,
      normalizedDraftImageKind,
      input.draft.contentLength ?? input.draft.content.trim().length,
      input.draft.publicationBlockedReason ?? null,
      input.existingDraftId,
    ).run();

    await persistStructuredDraftFields(env, input.existingDraftId, input.draft);

    return input.existingDraftId;
  }

  const result = await env.DB.prepare(`
    INSERT INTO article_drafts (cluster_id, title, slug, excerpt, content, tags, category, quality_score, status, image_url, image_alt, image_credit, image_source, image_query, image_prompt, image_kind, content_length, publication_blocked_reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
  `).bind(
    input.clusterId,
    input.draft.title,
    slug,
    input.draft.excerpt,
    input.draft.content,
    tags,
    input.category,
    input.qualityScore,
    input.draft.imageUrl ?? null,
    input.draft.imageAlt ?? null,
    input.draft.imageCredit ?? null,
    input.draft.imageSource ?? null,
    input.draft.imageQuery ?? null,
    input.draft.imagePrompt ?? null,
    normalizedDraftImageKind,
    input.draft.contentLength ?? input.draft.content.trim().length,
    input.draft.publicationBlockedReason ?? null,
  ).run();

  const draftId = Number(result.meta.last_row_id);
  await persistStructuredDraftFields(env, draftId, input.draft);
  return draftId;
}

async function persistStructuredDraftFields(env: Env, draftId: number, draft: GeneratedDraftPayload) {
  await env.DB.prepare(`
    UPDATE article_drafts
    SET introduction = ?, sections_json = ?, key_takeaways_json = ?, conclusion = ?, content_schema_version = 1
    WHERE id = ?
  `).bind(
    draft.introduction ?? null,
    draft.sectionsJson ?? null,
    JSON.stringify(draft.keyTakeaways ?? []),
    draft.conclusion ?? null,
    draftId,
  ).run();
}

async function recordQueueEvent(env: Env, body: unknown) {
  try {
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS worker_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT,
        payload TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `).run();

    const type = typeof body === "object" && body && "type" in body ? String((body as { type: unknown }).type) : "unknown";
    await env.DB.prepare("INSERT INTO worker_events (type, payload) VALUES (?, ?)").bind(type, JSON.stringify(body)).run();
  } catch {
    // Queue consumers should not poison the batch because event logging failed.
  }
}

async function countRows(env: Env, table: string) {
  const result = await env.DB.prepare(`SELECT COUNT(*) AS count FROM ${table}`).first<{ count: number }>();
  return result?.count ?? 0;
}

async function d1List(env: Env, query: string) {
  const result = await env.DB.prepare(query).all();
  return json(result.results ?? []);
}

function route(method: string, path: string, handler: Handler): Route {
  const keys: string[] = [];
  const pattern = new RegExp(`^${path.replace(/:([^/]+)/g, (_, key: string) => {
    keys.push(key);
    return "([^/]+)";
  })}/?$`);

  return { method, pattern, keys, handler };
}

function matchRoute(method: string, pathname: string) {
  for (const routeItem of routes) {
    if (routeItem.method !== method) {
      continue;
    }

    const match = routeItem.pattern.exec(pathname);

    if (!match) {
      continue;
    }

    const params = Object.fromEntries(routeItem.keys.map((key, index) => [key, decodeURIComponent(match[index + 1])]));
    return { route: routeItem, params };
  }

  return undefined;
}

async function readJson<T>(request: Request): Promise<T> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return {} as T;
  }

  return request.json() as Promise<T>;
}

function isAllowedCategory(category: string): boolean {
  return resolveCategory(category) !== null;
}

function limitFromUrl(url: URL, fallback = 100) {
  const rawLimit = Number(url.searchParams.get("limit") ?? fallback);
  return Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : fallback, 1), 2000);
}

function normalizeQueueJob(body: unknown): QueueJob {
  if (!body || typeof body !== "object") {
    return {};
  }

  const candidate = body as Record<string, unknown>;
  return {
    type: typeof candidate.type === "string" ? candidate.type : undefined,
    cluster_id: numberFromUnknown(candidate.cluster_id ?? candidate.clusterId ?? getNestedValue(candidate.payload, "cluster_id") ?? getNestedValue(candidate.payload, "clusterId")),
    article_id: articleIdentifierFromUnknown(candidate.article_id ?? candidate.articleId ?? getNestedValue(candidate.payload, "article_id") ?? getNestedValue(candidate.payload, "articleId")),
    source_table: candidate.source_table === "articles" || candidate.source_table === "article_drafts" ? candidate.source_table : undefined,
    force: booleanFromUnknown(candidate.force ?? getNestedValue(candidate.payload, "force")),
    require_apify: booleanFromUnknown(candidate.require_apify ?? getNestedValue(candidate.payload, "require_apify")),
    created_at: typeof candidate.created_at === "string" ? candidate.created_at : undefined,
    limit: typeof candidate.limit === "number" ? candidate.limit : undefined,
    chain: typeof candidate.chain === "boolean" ? candidate.chain : undefined,
    level: typeof candidate.level === "string" ? candidate.level : undefined,
    run: typeof candidate.run === "string" ? candidate.run : undefined,
    seq: typeof candidate.seq === "number" ? candidate.seq : undefined,
  };
}

function getNestedValue(value: unknown, key: string) {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  return (value as Record<string, unknown>)[key];
}

function numberFromUnknown(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

function booleanFromUnknown(value: unknown) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return value > 0;
  }

  if (typeof value === "string") {
    return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
  }

  return false;
}

/**
 * Valeur héritée (libellé, slug, alias) → identifiant officiel du registre. Une valeur inconnue
 * est classée par le moteur centralisé (jamais de catégorie inventée).
 */
function normalizeCategoryValue(value?: string | null): CategoryId {
  if (!value) return "international";
  const cleaned = decodeHtmlEntities(value).trim();
  return resolveCategory(cleaned) ?? classifyArticle({ title: cleaned }).category;
}

function getOpenRouterModel(env: Env) {
  const model = env.OPENROUTER_MODEL?.trim();

  if (!model || model === "REPLACE_IN_CLOUDFLARE") {
    return "qwen/qwen3.6-flash";
  }

  return model;
}

function getOpenRouterFallbackModel(env: Env) {
  const model = env.OPENROUTER_FALLBACK_MODEL?.trim();

  if (!model || model === "REPLACE_IN_CLOUDFLARE") {
    // openai/gpt-oss-120b:free a ete retire par OpenRouter (404) ; fallback gratuit de secours.
    return "google/gemma-4-26b-a4b-it:free";
  }

  return model;
}

class OpenRouterError extends Error {
  status?: number;
  model: string;
  // 401/403 = cle invalide : inutile de tenter le fallback ou de continuer la boucle.
  fatalAuth: boolean;

  constructor(message: string, model: string, status?: number) {
    super(message);
    this.name = "OpenRouterError";
    this.model = model;
    this.status = status;
    this.fatalAuth = status === 401 || status === 403;
  }
}

function isOpenRouterOutage(error: unknown): error is OpenRouterError {
  return error instanceof OpenRouterError && (error.fatalAuth || error.status === 402);
}

type OpenRouterCallOptions = {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  stage: string;
  ref?: string | number;
  /** Si le credit refuse la reservation de maxTokens (HTTP 402), nouvel essai avec cette valeur. */
  minTokensOn402?: number;
  /** Ordre de modeles explicite (ex. relecteur) ; par defaut principal puis secours. */
  models?: string[];
};

type OpenRouterCallSuccess = {
  ok: true;
  text: string;
  model: string;
  status: number;
  durationMs: number;
};

async function openRouterChatOnce(env: Env, model: string, options: OpenRouterCallOptions): Promise<OpenRouterCallSuccess> {
  if (!env.OPENROUTER_API_KEY) {
    console.error(JSON.stringify({
      stage: options.stage,
      event: "openrouter_missing_key",
      ref: options.ref ?? null,
      model,
      hasApiKey: false,
    }));
    throw new OpenRouterError("OPENROUTER_API_KEY absente des secrets du Worker", model);
  }

  const startedAt = Date.now();
  let response: Response;

  try {
    response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://bobo-news.com",
        "X-Title": "Bobo News Worker",
      },
      body: JSON.stringify({
        model,
        temperature: options.temperature ?? 0.5,
        max_tokens: options.maxTokens ?? 16000,
        // Les modeles « a raisonnement » (ex. nemotron) consommaient tout le
        // budget en reflexion et renvoyaient un contenu vide : on limite l'effort
        // et on n'exige que la reponse finale. Ignore par les autres modeles.
        reasoning: { effort: "low", exclude: true },
        messages: [
          { role: "system", content: options.systemPrompt },
          { role: "user", content: options.userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
    });
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const message = error instanceof Error ? error.message : "Erreur reseau inconnue";
    console.error(JSON.stringify({
      stage: options.stage,
      event: "openrouter_network_error",
      ref: options.ref ?? null,
      model,
      durationMs,
      error: message,
    }));
    throw new OpenRouterError(`Erreur reseau/timeout OpenRouter (${message})`, model);
  }

  const durationMs = Date.now() - startedAt;

  if (!response.ok) {
    let providerMessage = "";
    try {
      const errorBody = (await response.text()).slice(0, 600);
      providerMessage = errorBody;
      const parsed = JSON.parse(errorBody) as { error?: { message?: string } };
      if (parsed?.error?.message) {
        providerMessage = parsed.error.message;
      }
    } catch {
      // corps illisible : on garde ce qu'on a.
    }

    console.error(JSON.stringify({
      stage: options.stage,
      event: "openrouter_http_error",
      ref: options.ref ?? null,
      model,
      status: response.status,
      durationMs,
      error: providerMessage || "sans detail",
    }));
    throw new OpenRouterError(`OpenRouter HTTP ${response.status} (${model}) : ${providerMessage || "sans detail"}`, model, response.status);
  }

  let text = "";
  try {
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
    };
    text = getOpenRouterText(payload.choices?.[0]?.message?.content);
  } catch (error) {
    // L'abort du timeout peut aussi frapper pendant la lecture du corps :
    // on le convertit en OpenRouterError pour garder modele + duree dans les logs.
    const message = error instanceof Error ? error.message : "Lecture du corps impossible";
    console.error(JSON.stringify({
      stage: options.stage,
      event: "openrouter_body_error",
      ref: options.ref ?? null,
      model,
      status: response.status,
      durationMs: Date.now() - startedAt,
      error: message,
    }));
    throw new OpenRouterError(`Lecture de la reponse OpenRouter interrompue (${model}) : ${message}`, model, response.status);
  }

  console.log(JSON.stringify({
    stage: options.stage,
    event: "openrouter_response",
    ref: options.ref ?? null,
    model,
    status: response.status,
    durationMs,
    contentLength: text.length,
    success: text.length > 0,
  }));

  if (!text) {
    throw new OpenRouterError(`OpenRouter a retourne un contenu vide (${model})`, model, response.status);
  }

  return { ok: true, text, model, status: response.status, durationMs };
}

/**
 * Modeles a utiliser, classes par fiabilite recente (journal llm_calls) parmi
 * les modeles configures et le catalogue gratuit d'OpenRouter.
 */
/**
 * Essaie de courtes redactions sur des modeles gratuits pas encore (ou mal)
 * notes, pour que le classement trouve un modele qui repond reellement.
 */
async function probeFreeModels(env: Env, count: number) {
  if (!env.OPENROUTER_API_KEY) return;
  const catalog = await getFreeModelCatalog(env.DB);
  const stats = await getModelStats(env.DB, 24);
  const configured = [getOpenRouterModel(env), getOpenRouterFallbackModel(env), env.OPENROUTER_REVIEW_MODEL?.trim() ?? ""].filter(Boolean);
  const candidates = [...new Set([...configured, ...catalog])]
    .filter((model) => (stats.get(model)?.success ?? 0) === 0 && (stats.get(model)?.failure ?? 0) < 2)
    .slice(0, count);
  for (const model of candidates) {
    const startedAt = Date.now();
    try {
      const result = await openRouterChatOnce(env, model, {
        systemPrompt: "Tu es journaliste. Reponds en francais, en texte brut.",
        userPrompt: "Ecris trois paragraphes (environ 250 mots) expliquant ce qu'est une election de mi-mandat, sans citer de nom de personne ni de date.",
        maxTokens: 900,
        temperature: 0.4,
        timeoutMs: 60_000,
        stage: "llm_probe",
      });
      const ok = result.text.trim().length >= 800;
      await recordLlmCall(env.DB, { model, stage: "llm_probe", ok, status: 200, durationMs: Date.now() - startedAt, chars: result.text.length, error: ok ? null : "reponse trop courte" });
    } catch (error) {
      const failure = error instanceof OpenRouterError ? error : null;
      await recordLlmCall(env.DB, { model, stage: "llm_probe", ok: false, status: failure?.status ?? null, durationMs: Date.now() - startedAt, chars: 0, error: error instanceof Error ? error.message : String(error) });
    }
  }
}

async function rankedOpenRouterModels(env: Env, configured: string[]): Promise<string[]> {
  const base = [...new Set(configured.filter(Boolean))];
  try {
    const [catalog, stats] = await Promise.all([getFreeModelCatalog(env.DB), getModelStats(env.DB)]);
    const ranked = rankModels(base, catalog, stats, 3);
    return ranked.length ? ranked : base;
  } catch {
    return base;
  }
}

function workersAiModels(env: Env, stage: string): string[] {
  const tier = tierForStage(stage);
  const configured = tier === "review" ? env.WORKERS_AI_REVIEW_MODEL?.trim() : tier === "write" ? env.WORKERS_AI_MODEL?.trim() : undefined;
  const defaults = tier === "review" ? DEFAULT_REVIEW_MODELS : tier === "assist" ? DEFAULT_ASSIST_MODELS : DEFAULT_WRITE_MODELS;
  return [...new Set([configured, ...defaults].filter((model): model is string => Boolean(model)))];
}

function workersAiDailyLimit(env: Env) {
  const value = Number(env.WORKERS_AI_DAILY_NEURONS);
  const rate = Number(env.AI_USD_PER_1000);
  const cap = Number(env.AI_DAILY_USD);
  const allowance = Number.isFinite(rate) && rate > 0 && Number.isFinite(cap) && cap >= 0 ? Math.floor(1000 * cap / rate) : 0;
  return Math.min(Number.isFinite(value) && value > 0 ? value : FREE_DAILY_NEURONS, FREE_DAILY_NEURONS + allowance);
}

/**
 * Redaction gratuite via Workers AI (allocation quotidienne du compte
 * Cloudflare). Retourne null si aucun modele n'a abouti ; `errors` recoit
 * les raisons, `quotaReached` indique que l'allocation du jour est epuisee.
 */
async function workersAiChat(env: Env, options: OpenRouterCallOptions, errors: string[]): Promise<{ result: OpenRouterCallSuccess | null; quotaReached: boolean }> {
  if (!env.AI) return { result: null, quotaReached: false };
  const tier = tierForStage(options.stage);
  const limit = workersAiDailyLimit(env);
  const maxTokens = Math.min(options.maxTokens ?? 4_000, 8_000);
  const deadline = Date.now() + Math.round((options.timeoutMs ?? 60_000) * 1.3);
  for (const model of workersAiModels(env, options.stage)) {
    // Compteur illisible (incident D1 ponctuel) : la rédaction continue, le plafond reste appliqué au passage suivant.
    const { used, exhausted } = await neuronsUsedToday(env.DB).catch(() => ({ used: 0, exhausted: false }));
    // Estimation prudente : entree complete + la moitie de la sortie maximale.
    const estimate = neuronCost(model, estimateTokens(options.systemPrompt + options.userPrompt), Math.min(maxTokens, 3_000) / 2);
    if (exhausted || !canSpendNeurons(used, estimate, tier, limit)) {
      errors.push(`Workers AI : budget du jour atteint (${Math.round(used)}/${limit} neurones)`);
      return { result: null, quotaReached: true };
    }
    const remaining = deadline - Date.now();
    if (remaining < 10_000) break;
    try {
      const call = await runWorkersAi(env.AI, model, {
        systemPrompt: options.systemPrompt,
        userPrompt: options.userPrompt,
        maxTokens,
        temperature: options.temperature ?? 0.5,
        timeoutMs: Math.min(options.timeoutMs ?? 60_000, remaining),
      });
      await recordNeurons(env.DB, options.stage, call.neurons, Boolean(call.text));
      const ok = call.text.length > 0;
      await recordLlmCall(env.DB, { model, stage: options.stage, ok, status: 200, durationMs: call.durationMs, chars: call.text.length, error: ok ? null : "reponse vide" });
      console.log(JSON.stringify({ stage: options.stage, event: "workers_ai_response", ref: options.ref ?? null, model, durationMs: call.durationMs, contentLength: call.text.length, neurons: Math.round(call.neurons) }));
      if (ok) return { result: { ok: true, text: call.text, model, status: 200, durationMs: call.durationMs }, quotaReached: false };
      errors.push(`${model} : reponse vide`);
    } catch (error) {
      const failure = error instanceof WorkersAiError ? error : new WorkersAiError(error instanceof Error ? error.message : String(error), model);
      await recordNeurons(env.DB, options.stage, 0, false, failure.exhausted);
      await recordLlmCall(env.DB, { model, stage: options.stage, ok: false, status: null, durationMs: 0, chars: 0, error: failure.message });
      console.error(JSON.stringify({ stage: options.stage, event: "workers_ai_error", ref: options.ref ?? null, model, error: failure.message }));
      errors.push(failure.message);
      if (failure.exhausted) return { result: null, quotaReached: true };
    }
  }
  return { result: null, quotaReached: false };
}

/**
 * Appel LLM unique pour tout le Worker, avec bascule automatique :
 *   1. Cloudflare Workers AI (principal, plafonné par AI_DAILY_USD et AI_MONTHLY_USD) ;
 *   2. OpenRouter (secours, si OPENROUTER_API_KEY) ;
 *   3. Gemini API (secours indépendant, si GEMINI_API_KEY).
 * Chaque fournisseur a un disjoncteur persistant (ai_provider_health) : un fournisseur en
 * panne, à court de quota ou à clé refusée est écarté temporairement puis réessayé seul.
 * Quand aucun fournisseur n'est disponible, l'erreur porte le statut 402 : le créneau
 * s'arrête proprement et le suivant réessaie (aucune boucle).
 */
async function openRouterChat(env: Env, options: OpenRouterCallOptions): Promise<OpenRouterCallSuccess> {
  const breakers = await readBreakers(env.DB);
  const openRouterCap = positiveLimit(env.OPENROUTER_DAILY_CALLS, 300);
  const geminiCap = positiveLimit(env.GEMINI_DAILY_CALLS, 200);
  try {
    const { result } = await failover<OpenRouterCallSuccess>([
      {
        name: "workers-ai",
        configured: Boolean(env.AI),
        precheck: async () => (await aiMonthBudgetReached(env)) ? `budget mensuel atteint (${env.AI_MONTHLY_USD} USD)` : null,
        call: async () => {
          const errors: string[] = [];
          const free = await workersAiChat(env, options, errors);
          if (free.result) return free.result;
          throw new WorkersAiError(errors.join(" ; ") || "Workers AI : aucune réponse", "workers-ai", free.quotaReached);
        },
        // Notre propre plafond de dépense n'est pas une panne du fournisseur.
        classify: (error) => {
          const message = error instanceof Error ? error.message : String(error);
          if (/budget du jour atteint/.test(message)) return null;
          const quota = error instanceof WorkersAiError && error.exhausted;
          return { ok: false, error: message, quota, status: quota ? 429 : 503 };
        },
      },
      {
        name: "openrouter",
        configured: Boolean(env.OPENROUTER_API_KEY),
        precheck: async () => (await providerCallsToday(env.DB, "openrouter")) >= openRouterCap ? `plafond de ${openRouterCap} appels/jour atteint` : null,
        call: async () => { await countProviderCall(env.DB, "openrouter"); return openRouterChatPaidOrFree(env, options); },
        classify: (error) => ({ ok: false, status: error instanceof OpenRouterError ? error.status ?? null : null, error: error instanceof Error ? error.message : String(error) }),
      },
      {
        name: "gemini",
        configured: Boolean(env.GEMINI_API_KEY),
        precheck: async () => (await providerCallsToday(env.DB, "gemini")) >= geminiCap ? `plafond de ${geminiCap} appels/jour atteint` : null,
        call: async () => {
          const startedAt = Date.now();
          try {
            const call = await withBackoff(async () => {
              await countProviderCall(env.DB, "gemini");
              return geminiChat(env.GEMINI_API_KEY!, { model: env.GEMINI_MODEL?.trim(), systemPrompt: options.systemPrompt, userPrompt: options.userPrompt, maxTokens: options.maxTokens, temperature: options.temperature, timeoutMs: options.timeoutMs });
            }, { attempts: 2, statusOf: (error) => error instanceof GeminiError ? error.status : null, deadline: startedAt + (options.timeoutMs ?? 60_000) * 1.5 });
            await recordLlmCall(env.DB, { model: call.model, stage: options.stage, ok: true, status: 200, durationMs: call.durationMs, chars: call.text.length });
            return { ok: true, text: call.text, model: call.model, status: 200, durationMs: call.durationMs };
          } catch (error) {
            const failure = error instanceof GeminiError ? error : new GeminiError(error instanceof Error ? error.message : String(error), null);
            await recordLlmCall(env.DB, { model: `gemini/${env.GEMINI_MODEL?.trim() || "default"}`, stage: options.stage, ok: false, status: failure.status, durationMs: Date.now() - startedAt, chars: 0, error: failure.message });
            throw failure;
          }
        },
        classify: (error) => ({ ok: false, status: error instanceof GeminiError ? error.status : null, error: error instanceof Error ? error.message : String(error), retryAfterMs: error instanceof GeminiError ? error.retryAfterMs : null }),
      },
    ], breakers, (state) => saveBreaker(env.DB, state));
    return result;
  } catch (error) {
    const errors = error instanceof AllProvidersFailedError ? error.errors : [error instanceof Error ? error.message : String(error)];
    console.error(JSON.stringify({ stage: options.stage, event: "ai_all_providers_failed", ref: options.ref ?? null, errors: errors.map((message) => message.slice(0, 200)) }));
    // 402 : le créneau s'arrête proprement, le suivant réessaie (aucune boucle).
    throw new OpenRouterError(`Aucun fournisseur IA disponible : ${errors.join(" ; ")}`.slice(0, 900), "multi", 402);
  }
}

let monthBudgetCache: { at: number; reached: boolean } | null = null;
/** Budget IA mensuel (Workers AI au-delà du gratuit) ; relu au plus une fois par minute. */
async function aiMonthBudgetReached(env: Env) {
  const cap = Number(env.AI_MONTHLY_USD);
  if (!(cap > 0)) return false;
  if (monthBudgetCache && Date.now() - monthBudgetCache.at < 60_000) return monthBudgetCache.reached;
  const cost = await workersAiMonthCostUsd(env.DB, Number(env.AI_USD_PER_1000)).catch(() => 0);
  monthBudgetCache = { at: Date.now(), reached: cost >= cap };
  return monthBudgetCache.reached;
}

/** États des fournisseurs pour Mission Control et le superviseur (jamais de clé). */
async function providerStatuses(env: Env) {
  const breakers = await readBreakers(env.DB);
  const configured: Record<ProviderName, boolean> = { "workers-ai": Boolean(env.AI), openrouter: Boolean(env.OPENROUTER_API_KEY), gemini: Boolean(env.GEMINI_API_KEY) };
  return PROVIDER_ORDER.map((name) => describeBreaker(breakers[name] as BreakerState, configured[name]));
}

async function openRouterChatPaidOrFree(env: Env, options: OpenRouterCallOptions): Promise<OpenRouterCallSuccess> {
  const models = await rankedOpenRouterModels(env, options.models ?? [getOpenRouterModel(env), getOpenRouterFallbackModel(env)]);
  const errors: string[] = [];
  let lastError: OpenRouterError | undefined;
  // Budget global : un modele qui expire ne doit pas priver le suivant de temps.
  const perModelTimeout = options.timeoutMs ?? 60_000;
  const deadline = Date.now() + Math.round(perModelTimeout * 1.6);

  for (const [index, model] of models.entries()) {
    const remaining = deadline - Date.now();
    if (index > 0 && remaining < 30_000) break;
    const attemptOptions = { ...options, timeoutMs: Math.max(30_000, Math.min(perModelTimeout, remaining)) };
    const attemptStartedAt = Date.now();
    if (index > 0) {
      console.log(JSON.stringify({
        stage: options.stage,
        event: "openrouter_fallback_attempt",
        ref: options.ref ?? null,
        model,
        previousError: lastError?.message ?? null,
      }));
    }

    try {
      const success = await openRouterChatOnce(env, model, attemptOptions);
      await recordLlmCall(env.DB, { model, stage: options.stage, ok: true, status: 200, durationMs: Date.now() - attemptStartedAt, chars: success.text.length });
      return success;
    } catch (error) {
      if (!(error instanceof OpenRouterError)) throw error;

      if (error.status === 402 && options.minTokensOn402 && options.minTokensOn402 < (options.maxTokens ?? 16000)) {
        try {
          const success = await openRouterChatOnce(env, model, { ...attemptOptions, maxTokens: options.minTokensOn402 });
          await recordLlmCall(env.DB, { model, stage: options.stage, ok: true, status: 200, durationMs: Date.now() - attemptStartedAt, chars: success.text.length });
          return success;
        } catch (retryError) {
          if (!(retryError instanceof OpenRouterError)) throw retryError;
          error = retryError;
        }
      }

      const failure = error as OpenRouterError;
      await recordLlmCall(env.DB, { model, stage: options.stage, ok: false, status: failure.status ?? null, durationMs: Date.now() - attemptStartedAt, chars: 0, error: failure.message });
      lastError = failure;
      errors.push(failure.message);
      // Cle invalide : les autres modeles echoueraient avec la meme cle.
      if (failure.fatalAuth) throw failure;
    }
  }

  if (!lastError) throw new OpenRouterError("Aucun modele OpenRouter configure", "none");
  if (errors.length === 1) throw lastError;
  throw new OpenRouterError(`Tous les modeles ont echoue : ${errors.join(" ; ")}`.slice(0, 900), lastError.model, lastError.status);
}

function createDraftSlug(title: string, clusterId: number) {
  const base = decodeHtmlEntities(title)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&[^;\s]+;/g, " ")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .toLowerCase();

  return `${base || "draft"}-${clusterId}`.slice(0, 140);
}

function normalizeDraftText(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  return decodeHtmlEntities(value).replace(/\s+/g, " ").trim();
}

function normalizeDraftContent(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  return decodeHtmlEntities(value)
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeDraftTags(value: unknown) {
  const rawTags = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];

  const tags = rawTags
    .map((tag) => normalizeDraftText(tag))
    .filter(Boolean)
    .map((tag) => tag.toLowerCase())
    .filter((tag, index, list) => list.indexOf(tag) === index);

  return tags.length > 0 ? tags.slice(0, 6) : ["actualite"];
}

function deriveTagsFromItems(items: ClusterSourceRow[]) {
  const tags = items
    .flatMap((item) => decodeHtmlEntities(item.title ?? "").split(/[^a-zA-Z0-9]+/))
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length >= 4)
    .filter((token) => !["cette", "dans", "avec", "pour", "plusieurs", "ainsi", "leurs", "chez"].includes(token))
    .filter((token, index, list) => list.indexOf(token) === index);

  return tags.slice(0, 6);
}

function getOpenRouterText(content: string | Array<{ type?: string; text?: string }> | undefined) {
  if (typeof content === "string") {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((item) => (typeof item.text === "string" ? item.text.trim() : ""))
      .filter(Boolean)
      .join("\n")
      .trim();
  }

  return "";
}

function extractJsonObject(content: string) {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");

  if (start < 0 || end < 0 || end <= start) {
    return null;
  }

  return content.slice(start, end + 1);
}

function decodeHtmlEntities(value: string) {
  const namedEntities: Record<string, string> = {
    amp: "&",
    apos: "'",
    quot: "\"",
    nbsp: " ",
    lt: "<",
    gt: ">",
    eacute: "e",
    egrave: "e",
    ecirc: "e",
    agrave: "a",
    rsquo: "'",
    lsquo: "'",
    ndash: "-",
    mdash: "-",
  };

  return value
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (_, entity: string) => namedEntities[entity.toLowerCase()] ?? " ");
}

function parseFeedItems(xml: string): ParsedFeedItem[] {
  const rssItems = matchXmlBlocks(xml, "item");
  if (rssItems.length > 0) {
    const parsedItems: ParsedFeedItem[] = [];

    for (const block of rssItems) {
      const title = cleanFeedText(firstXmlValue(block, ["title"]));
      const url = cleanFeedText(firstXmlValue(block, ["link"]));
      const rawDescription = firstXmlValue(block, ["description", "content:encoded"]); const description = sanitizeFeedDescription(rawDescription);
      const publishedAt = normalizePublishedAt(firstXmlValue(block, ["pubDate", "dc:date", "published"]));
      const image = extractFeedImage(block, rawDescription, title);

      if (!title || !url) {
        continue;
      }

      parsedItems.push({ title, url, description, publishedAt, ...image });
    }

    return parsedItems;
  }

  const parsedEntries: ParsedFeedItem[] = [];

  for (const block of matchXmlBlocks(xml, "entry")) {
      const title = cleanFeedText(firstXmlValue(block, ["title"]));
      const url = cleanFeedText(firstXmlAttribute(block, "link", "href") ?? firstXmlValue(block, ["link"]));
      const rawDescription = firstXmlValue(block, ["summary", "content"]); const description = sanitizeFeedDescription(rawDescription);
      const publishedAt = normalizePublishedAt(firstXmlValue(block, ["published", "updated"]));
      const image = extractFeedImage(block, rawDescription, title);

      if (!title || !url) {
        continue;
      }

      parsedEntries.push({ title, url, description, publishedAt, ...image });
  }

  return parsedEntries;
}

function cleanFeedText(value?: string | null) {
  return decodeHtmlEntities(value ?? "").replace(/\s+/g, " ").trim();
}

function extractFeedImage(xml: string, description: string, title: string) {
  const candidates = [
    firstXmlAttribute(xml, "media:content", "url"),
    firstXmlAttribute(xml, "media:thumbnail", "url"),
    firstXmlAttribute(xml, "enclosure", "url"),
    firstXmlAttribute(xml, "itunes:image", "href"),
    firstXmlAttribute(xml, "image", "href"),
    extractMetaContent(xml, "og:image"),
    extractImageFromHtml(description),
  ];

  const imageUrl = candidates.map((value) => cleanFeedText(value)).find((candidate) => isValidImageUrl(candidate));

  if (!imageUrl) {
    return {};
  }

  return {
    imageUrl,
    imageAlt: title || "Illustration d'actualité",
  };
}

function extractImageFromHtml(value: string) {
  const match = /<img[^>]+src="([^"]+)"/i.exec(value);
  return match?.[1] ?? "";
}

function extractMetaContent(xml: string, propertyName: string) {
  const pattern = new RegExp(`<meta\\b[^>]*property="${escapeRegex(propertyName)}"[^>]*content="([^"]+)"[^>]*\\/?>`, "i");
  return pattern.exec(xml)?.[1] ?? "";
}

function sanitizeFeedDescription(value: string) {
  return cleanFeedText(value.replace(/<[^>]+>/g, " "));
}

function normalizePublishedAt(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : trimmed;
}

function matchXmlBlocks(xml: string, tagName: string) {
  const pattern = new RegExp(`<${escapeRegex(tagName)}\\b[^>]*>([\\s\\S]*?)</${escapeRegex(tagName)}>`, "gi");
  const blocks: string[] = [];

  for (const match of xml.matchAll(pattern)) {
    const block = match[1]?.trim();
    if (block) {
      blocks.push(block);
    }
  }

  return blocks;
}

function firstXmlValue(xml: string, tagNames: string[]) {
  for (const tagName of tagNames) {
    const pattern = new RegExp(`<${escapeRegex(tagName)}\\b[^>]*>([\\s\\S]*?)</${escapeRegex(tagName)}>`, "i");
    const match = pattern.exec(xml);

    if (match?.[1]) {
      return stripCdata(match[1]);
    }
  }

  return "";
}

function firstXmlAttribute(xml: string, tagName: string, attributeName: string) {
  const pattern = new RegExp(`<${escapeRegex(tagName)}\\b[^>]*\\s${escapeRegex(attributeName)}="([^"]+)"[^>]*\\/?>`, "i");
  return pattern.exec(xml)?.[1] ?? "";
}

function stripCdata(value: string) {
  return value.replace(/^<!\[CDATA\[/, "").replace(/\]\]>$/, "");
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tokenizeForClustering(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length >= 4)
    .filter((token) => !["avec", "pour", "dans", "face", "contre", "direct", "apres", "avant", "leurs", "cette"].includes(token));
}

function countTokenOverlap(left: string[], right: Set<string>) {
  let overlap = 0;
  for (const token of left) {
    if (right.has(token)) {
      overlap += 1;
    }
  }
  return overlap;
}

function getClusterDisplayTitle(cluster?: ClusterRow | null) {
  if (!cluster) {
    return undefined;
  }

  return decodeHtmlEntities(cluster.main_title ?? cluster.title ?? "").trim() || undefined;
}

function json(data: unknown, status = 200) {
  return withCors(
    Response.json(data, {
      status,
      headers: {
        "cache-control": "no-store",
      },
    }),
  );
}

function withCors(response: Response) {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", "*");
  headers.set("access-control-allow-methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  headers.set("access-control-allow-headers", "content-type, authorization");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// ---------------------------------------------------------------------------
// Table `articles` : source canonique des articles éditoriaux réels
// (CRUD depuis /admin + lecture publique). Distincte de `article_drafts`,
// qui reste réservée au pipeline RSS/IA. Publier un draft doit créer/mettre
// à jour une ligne dans `articles`. Les lectures publiques basculent sur les
// drafts publiés tant que `articles` est vide (fallback de migration).
// ---------------------------------------------------------------------------

const allowedArticleStatuses = ["draft", "published", "scheduled", "archived"] as const;
const allowedArticleBadges = ["Nouveau", "Mis à jour", "En direct", "Analyse", "Flash", "Vidéo"] as const;

type ArticleRow = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  chapo?: string | null;
  content: string;
  introduction?: string | null;
  sections_json?: string | null;
  key_takeaways_json?: string | null;
  conclusion?: string | null;
  category: string;
  category_id?: string | null;
  image_url?: string | null;
  image_alt?: string | null;
  image_credit?: string | null;
  image_source?: string | null;
  image_kind?: string | null;
  source_name?: string | null;
  source_url?: string | null;
  source_display?: string | null;
  published_at?: string | null;
  updated_at?: string | null;
  created_at: string;
  reading_time?: number | null;
  reading_time_minutes?: number | null;
  score?: number | null;
  status: string;
  badge?: string | null;
  tags_json?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  related_articles_json?: string | null;
  is_video?: number | null;
  publication_blocked_reason?: string | null;
  forced_publication?: number | null;
  forced_publication_reason?: string | null;
  character_count?: number | null;
  word_count?: number | null;
  quality_score?: number | null;
  factual_score?: number | null;
  relevance_score?: number | null;
  is_featured?: number | null;
  is_breaking?: number | null;
  event_date?: string | null;
  scheduled_at?: string | null;
  rejection_code?: string | null;
  rejection_reason?: string | null;
  failure_code?: string | null;
  failure_message?: string | null;
  content_hash?: string | null;
  semantic_group_id?: string | null;
  canonical_url?: string | null;
};

type ArticleWriteBody = Record<string, unknown>;

let articlesSchemaPromise: Promise<void> | null = null;

async function ensureArticlesSchema(env: Env) {
  if (!articlesSchemaPromise) {
    articlesSchemaPromise = (async () => {
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS articles (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          slug TEXT NOT NULL UNIQUE,
          excerpt TEXT NOT NULL,
          chapo TEXT,
          content TEXT NOT NULL,
          introduction TEXT,
          sections_json TEXT,
          key_takeaways_json TEXT,
          conclusion TEXT,
          content_schema_version INTEGER NOT NULL DEFAULT 1,
          category TEXT NOT NULL,
          image_url TEXT,
          image_alt TEXT,
          image_credit TEXT,
          image_source TEXT,
          image_kind TEXT,
          source_name TEXT,
          source_url TEXT,
          source_display TEXT,
          published_at TEXT,
          updated_at TEXT,
          created_at TEXT NOT NULL,
          reading_time INTEGER NOT NULL DEFAULT 1,
          score INTEGER,
          status TEXT NOT NULL DEFAULT 'draft',
          badge TEXT,
          tags_json TEXT,
          seo_title TEXT,
          seo_description TEXT,
          related_articles_json TEXT,
          is_video INTEGER DEFAULT 0
        )
      `).run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_articles_slug ON articles(slug)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_articles_status ON articles(status)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_articles_category ON articles(category)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_articles_published_at ON articles(published_at)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_articles_score ON articles(score)").run();

      // Colonnes additionnelles (migration 0006)
      const articleColumns = await getTableColumns(env, "articles");
      await ensureColumn(env, "articles", articleColumns, "category_id", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "character_count", "INTEGER NOT NULL DEFAULT 0");
      await ensureColumn(env, "articles", articleColumns, "word_count", "INTEGER NOT NULL DEFAULT 0");
      await ensureColumn(env, "articles", articleColumns, "reading_time_minutes", "INTEGER");
      await ensureColumn(env, "articles", articleColumns, "quality_score", "REAL");
      await ensureColumn(env, "articles", articleColumns, "factual_score", "REAL");
      await ensureColumn(env, "articles", articleColumns, "relevance_score", "REAL");
      await ensureColumn(env, "articles", articleColumns, "is_featured", "INTEGER NOT NULL DEFAULT 0");
      await ensureColumn(env, "articles", articleColumns, "is_breaking", "INTEGER NOT NULL DEFAULT 0");
      await ensureColumn(env, "articles", articleColumns, "event_date", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "scheduled_at", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "rejection_code", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "rejection_reason", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "failure_code", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "failure_message", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "content_hash", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "semantic_group_id", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "canonical_url", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "introduction", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "key_takeaways_json", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "conclusion", "TEXT");
      await ensureColumn(env, "articles", articleColumns, "content_schema_version", "INTEGER NOT NULL DEFAULT 1");

      // Index additionnels
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_articles_category_id ON articles(category_id)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_articles_scheduled_at ON articles(scheduled_at)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_articles_category_status ON articles(category_id, status)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_articles_content_hash ON articles(content_hash)").run();

      // Index pour article_sources
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_sources_article ON article_sources(article_id)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_sources_normalized_url ON article_sources(normalized_url)").run();

      // Index pour article_images
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_images_article ON article_images(article_id)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_images_validation ON article_images(validation_status)").run();

      // Index pour article_validation_results
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_validation_article ON article_validation_results(article_id)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_validation_code ON article_validation_results(code)").run();

      // Index pour article_pipeline_events
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_pipeline_article ON article_pipeline_events(article_id, created_at DESC)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_pipeline_run ON article_pipeline_events(automation_run_id)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_pipeline_event_type ON article_pipeline_events(event_type)").run();

      // Index pour publishing_slots
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_publishing_status_date ON publishing_slots(status, scheduled_at)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_publishing_article ON publishing_slots(article_id)").run();

      // Index pour queue_failures
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_queue_failures_unresolved ON queue_failures(resolved_at, last_failed_at DESC)").run();

      // Index pour search_logs
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_search_logs_created ON search_logs(created_at)").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_search_logs_query ON search_logs(normalized_query)").run();

      // Index pour automation_runs etendu
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_runs_status_started ON automation_runs(status, started_at DESC)").run();
    })().catch((error) => {
      articlesSchemaPromise = null;
      throw error;
    });
  }

  await articlesSchemaPromise;
}

function serializeJsonField(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

function parseJsonField<T>(value: string | null | undefined, fallback: T): T {
  if (!value) {
    return fallback;
  }
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function strValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function articleSlugify(title: string) {
  const base = decodeHtmlEntities(title)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&[^;\s]+;/g, " ")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .toLowerCase();
  return base || "article";
}

function estimateReadingTime(content: string) {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function normalizeCategorySlug(value?: string | null): CategoryId {
  return resolveCategory(value ?? "") ?? "international";
}

function normalizeArticleStatusValue(value?: string) {
  const v = (value ?? "").trim().toLowerCase();
  return (allowedArticleStatuses as readonly string[]).includes(v) ? v : "draft";
}

function normalizeArticleBadgeValue(value?: string): string | null {
  if (!value) {
    return null;
  }
  const match = allowedArticleBadges.find((badge) => badge.toLowerCase() === value.trim().toLowerCase());
  return match ?? null;
}

function mapArticleRowToPublicArticle(row: ArticleRow) {
  const hasImage = Boolean(row.image_url?.trim());
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    chapo: row.chapo ?? undefined,
    content: row.content,
    introduction: row.introduction ?? undefined,
    sections: parseJsonField<unknown>(row.sections_json, undefined),
    keyTakeaways: parseJsonField<string[]>(row.key_takeaways_json, []),
    conclusion: row.conclusion ?? undefined,
    category: row.category,
    category_id: row.category_id ?? undefined,
    image_url: row.image_url ?? undefined,
    imageUrl: row.image_url ?? null,
    imageStatus: (row as any).image_status ?? (hasImage ? "ready" : "missing"),
    imageProvider: (row as any).image_search_provider ?? null,
    image_alt: hasImage ? row.image_alt ?? undefined : undefined,
    image_credit: hasImage ? row.image_credit ?? undefined : undefined,
    image_source: row.image_source ?? undefined,
    image_kind: hasImage ? normalizeImageKindValue(row.image_kind, true) : "missing",
    source_name: row.source_name ?? undefined,
    source_url: row.source_url ?? undefined,
    source_display: row.source_display ?? undefined,
    published_at: row.published_at ?? undefined,
    updated_at: row.updated_at ?? undefined,
    created_at: row.created_at,
    reading_time: row.reading_time ?? row.reading_time_minutes ?? 1,
    score: row.score ?? undefined,
    status: row.status,
    badge: row.badge ?? undefined,
    tags: parseJsonField<string[]>(row.tags_json, []),
    seo_title: row.seo_title ?? undefined,
    seo_description: row.seo_description ?? undefined,
    related_articles: parseJsonField<string[]>(row.related_articles_json, []),
    is_video: Boolean(row.is_video),
    video_url: (row as any).video_url ?? undefined,
    author_name: (row as any).author_name ?? undefined,
    source_table: "articles",
    publication_blocked_reason: (row as any).publication_blocked_reason ?? undefined,
    forced_publication: Boolean((row as any).forced_publication),
    forced_publication_reason: (row as any).forced_publication_reason ?? undefined,
    character_count: row.character_count ?? undefined,
    word_count: row.word_count ?? undefined,
    quality_score: row.quality_score ?? undefined,
    factual_score: row.factual_score ?? undefined,
    relevance_score: row.relevance_score ?? undefined,
    is_featured: Boolean(row.is_featured),
    is_breaking: Boolean(row.is_breaking),
    event_date: row.event_date ?? undefined,
    scheduled_at: row.scheduled_at ?? undefined,
    rejection_code: row.rejection_code ?? undefined,
    rejection_reason: row.rejection_reason ?? undefined,
    failure_code: row.failure_code ?? undefined,
    failure_message: row.failure_message ?? undefined,
    content_hash: row.content_hash ?? undefined,
    semantic_group_id: row.semantic_group_id ?? undefined,
    canonical_url: row.canonical_url ?? undefined,
  };
}

function mapDraftRowToPublicArticle(row: ClusterDraftRow) {
  const hasImage = Boolean(row.image_url?.trim());
  return {
    id: row.id ? String(row.id) : row.slug ?? "",
    title: row.title ?? "Article sans titre",
    slug: row.slug ?? "",
    excerpt: row.excerpt ?? "",
    content: row.content ?? row.excerpt ?? "",
    introduction: row.introduction ?? undefined,
    sections: parseJsonField<unknown>(row.sections_json, undefined),
    keyTakeaways: parseJsonField<string[]>(row.key_takeaways_json, []),
    conclusion: row.conclusion ?? undefined,
    tags: row.tags ?? "",
    category: normalizeCategorySlug(row.category),
    quality_score: row.quality_score ?? undefined,
    score: row.quality_score ?? undefined,
    created_at: row.created_at ?? undefined,
    published_at: row.published_at ?? undefined,
    updated_at: row.updated_at ?? undefined,
    image_url: row.image_url ?? undefined,
    imageUrl: row.image_url ?? null,
    imageStatus: (row as any).image_status ?? (hasImage ? "ready" : "missing"),
    imageProvider: (row as any).image_search_provider ?? null,
    image_alt: hasImage ? row.image_alt ?? undefined : undefined,
    image_credit: hasImage ? row.image_credit ?? undefined : undefined,
    image_source: row.image_source ?? undefined,
    image_kind: hasImage ? normalizeImageKindValue(row.image_kind, true) : "missing",
    image_query: row.image_query ?? undefined,
    image_prompt: row.image_prompt ?? undefined,
    // Priorite au contenu reel : content_length peut etre obsolete apres une
    // reparation ou une regeneration (source de faux "contenu court").
    content_length: row.content?.trim().length ?? row.content_length ?? 0,
    publication_blocked_reason: row.publication_blocked_reason ?? undefined,
    // Les requetes publiques filtrent deja status='published' (colonne non
    // selectionnee) ; en admin on transmet le vrai statut du draft.
    status: row.status ?? "published",
    source_display: "discreet",
    source_table: "article_drafts",
    generation_model: (row as any).generation_model ?? undefined,
    generation_attempts: (row as any).generation_attempts ?? undefined,
    failure_reason: (row as any).failure_reason ?? undefined,
    last_generation_error: (row as any).last_generation_error ?? undefined,
    forced_publication: Boolean((row as any).forced_publication),
    forced_publication_reason: (row as any).forced_publication_reason ?? undefined,
  };
}

function getPublicArticleTime(value: unknown) {
  const record = value as { published_at?: string; publishedAt?: string; created_at?: string; createdAt?: string };
  return new Date(record.published_at ?? record.publishedAt ?? record.created_at ?? record.createdAt ?? 0).getTime();
}

function mapArticleInputToRow(body: ArticleWriteBody, existing?: ArticleRow): ArticleRow {
  const now = new Date().toISOString();
  const pick = (key: string, fallback?: string | null) => strValue(body[key]) ?? fallback ?? null;

  const title = strValue(body.title) ?? existing?.title ?? "";
  const content = strValue(body.content) ?? existing?.content ?? "";
  const excerpt = strValue(body.excerpt) ?? existing?.excerpt ?? "";
  const requestedStatus = normalizeArticleStatusValue(strValue(body.status) ?? existing?.status);
  // Regle bloquante : un article trop court ne peut jamais etre stocke comme publie.
  const status =
    requestedStatus === "published" && content.trim().length < MIN_PUBLISHED_ARTICLE_CHARACTERS && existing?.status !== "published"
      ? "draft"
      : requestedStatus;
  const slug = strValue(body.slug) ?? existing?.slug ?? articleSlugify(title);
  const category = normalizeCategorySlug(strValue(body.category) ?? existing?.category);

  const tags = Array.isArray(body.tags)
    ? (body.tags as unknown[]).map(String)
    : parseJsonField<string[]>(existing?.tags_json, []);
  const sections = body.sections !== undefined ? body.sections : parseJsonField<unknown>(existing?.sections_json, undefined);
  const introduction = strValue(body.introduction) ?? existing?.introduction ?? null;
  const keyTakeaways = Array.isArray(body.keyTakeaways)
    ? (body.keyTakeaways as unknown[]).map(String)
    : parseJsonField<string[]>(existing?.key_takeaways_json, []);
  const conclusion = strValue(body.conclusion) ?? existing?.conclusion ?? null;
  const related = Array.isArray(body.relatedArticles)
    ? (body.relatedArticles as unknown[]).map(String)
    : parseJsonField<string[]>(existing?.related_articles_json, []);

  const readingTime = numberFromUnknown(body.readingTime) ?? existing?.reading_time ?? estimateReadingTime(content);
  const score = numberFromUnknown(body.score) ?? existing?.score ?? null;

  const publishedAtInput = strValue(body.publishedAt) ?? existing?.published_at ?? undefined;
  const publishedAt = status === "published" ? publishedAtInput ?? now : publishedAtInput ?? null;

  const isVideo = body.isVideo !== undefined ? (booleanFromUnknown(body.isVideo) ? 1 : 0) : existing?.is_video ?? 0;

  return {
    id: existing?.id ?? strValue(body.id) ?? crypto.randomUUID(),
    title,
    slug,
    excerpt,
    chapo: pick("chapo", existing?.chapo),
    content,
    introduction,
    sections_json: serializeJsonField(sections),
    key_takeaways_json: serializeJsonField(keyTakeaways),
    conclusion,
    category,
    image_url: pick("imageUrl", existing?.image_url),
    image_alt: pick("imageAlt", existing?.image_alt),
    image_credit: pick("imageCredit", existing?.image_credit),
    image_source: pick("imageSource", existing?.image_source),
    image_kind: normalizeImageKindValue(pick("imageKind", existing?.image_kind), Boolean(pick("imageUrl", existing?.image_url))),
    source_name: pick("sourceName", existing?.source_name),
    source_url: pick("sourceUrl", existing?.source_url),
    source_display: pick("sourceDisplay", existing?.source_display),
    published_at: publishedAt,
    scheduled_at: strValue(body.scheduledAt) ?? existing?.scheduled_at ?? null,
    updated_at: now,
    created_at: existing?.created_at ?? strValue(body.createdAt) ?? now,
    reading_time: readingTime,
    score,
    status,
    badge: normalizeArticleBadgeValue(strValue(body.badge) ?? existing?.badge ?? undefined),
    tags_json: serializeJsonField(tags),
    seo_title: pick("seoTitle", existing?.seo_title),
    seo_description: pick("seoDescription", existing?.seo_description),
    related_articles_json: serializeJsonField(related),
    is_video: isVideo,
  };
}

async function upsertArticleRow(env: Env, row: ArticleRow) {
  // Les URLs de fournisseurs ne sont jamais persistées comme URL publiques.
  // Seules les URLs servies par le stockage média configuré, ou les fallbacks
  // éditoriaux internes, sont autorisées dans la table canonique.
  const publicBase = env.MEDIA_PUBLIC_URL?.replace(/\/$/, "");
  const managedImage = row.image_url && (row.image_url.startsWith("/media/") || (publicBase && row.image_url.startsWith(publicBase)));
  const safeImageUrl = managedImage || row.image_kind === "fallback" ? row.image_url : null;
  const safeImageKind = safeImageUrl ? row.image_kind : "fallback";
  const contentHash = computeContentHash(row.content);
  const wordCount = row.content.trim().split(/\s+/).filter(Boolean).length;
  const characterCount = row.content.length;

  await env.DB.prepare(`
    INSERT INTO articles (
      id, title, slug, excerpt, chapo, content, sections_json, category,
      image_url, image_alt, image_credit, image_source, image_kind,
      source_name, source_url, source_display,
      published_at, updated_at, created_at, reading_time, score, status, badge,
      tags_json, seo_title, seo_description, related_articles_json, is_video,
      category_id, character_count, word_count, reading_time_minutes,
      quality_score, factual_score, relevance_score,
      is_featured, is_breaking, event_date, scheduled_at,
      rejection_code, rejection_reason, failure_code, failure_message,
      content_hash, semantic_group_id, canonical_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title, slug = excluded.slug, excerpt = excluded.excerpt, chapo = excluded.chapo,
      content = excluded.content, sections_json = excluded.sections_json, category = excluded.category,
      image_url = excluded.image_url, image_alt = excluded.image_alt, image_credit = excluded.image_credit,
      image_source = excluded.image_source, image_kind = excluded.image_kind, source_name = excluded.source_name,
      source_url = excluded.source_url, source_display = excluded.source_display,
      published_at = excluded.published_at, updated_at = excluded.updated_at, reading_time = excluded.reading_time,
      score = excluded.score, status = excluded.status, badge = excluded.badge, tags_json = excluded.tags_json,
      seo_title = excluded.seo_title, seo_description = excluded.seo_description,
      related_articles_json = excluded.related_articles_json, is_video = excluded.is_video,
      category_id = excluded.category_id, character_count = excluded.character_count,
      word_count = excluded.word_count, reading_time_minutes = excluded.reading_time_minutes,
      quality_score = excluded.quality_score, factual_score = excluded.factual_score,
      relevance_score = excluded.relevance_score,
      is_featured = excluded.is_featured, is_breaking = excluded.is_breaking,
      event_date = excluded.event_date, scheduled_at = excluded.scheduled_at,
      rejection_code = excluded.rejection_code, rejection_reason = excluded.rejection_reason,
      failure_code = excluded.failure_code, failure_message = excluded.failure_message,
      content_hash = excluded.content_hash, semantic_group_id = excluded.semantic_group_id,
      canonical_url = excluded.canonical_url
  `).bind(
    row.id, row.title, row.slug, row.excerpt, row.chapo ?? null, row.content, row.sections_json ?? null, row.category,
    safeImageUrl ?? null, safeImageUrl ? row.image_alt ?? null : null, safeImageUrl ? row.image_credit ?? null : null, safeImageUrl ? row.image_source ?? null : null, safeImageKind ?? null,
    row.source_name ?? null, row.source_url ?? null, row.source_display ?? null,
    row.published_at ?? null, row.updated_at ?? null, row.created_at, row.reading_time ?? 1, row.score ?? null,
    row.status, row.badge ?? null, row.tags_json ?? null, row.seo_title ?? null, row.seo_description ?? null,
    row.related_articles_json ?? null, row.is_video ?? 0,
    row.category_id ?? null, row.character_count ?? characterCount, row.word_count ?? wordCount,
    row.reading_time_minutes ?? null,
    row.quality_score ?? null, row.factual_score ?? null, row.relevance_score ?? null,
    row.is_featured ?? 0, row.is_breaking ?? 0,
    row.event_date ?? null, row.scheduled_at ?? null,
    row.rejection_code ?? null, row.rejection_reason ?? null,
    row.failure_code ?? null, row.failure_message ?? null,
    row.content_hash ?? contentHash, row.semantic_group_id ?? null, row.canonical_url ?? null,
  ).run();

  await env.DB.prepare(`
    UPDATE articles
    SET introduction = ?, key_takeaways_json = ?, conclusion = ?, content_schema_version = 1
    WHERE id = ?
  `).bind(row.introduction ?? null, row.key_takeaways_json ?? null, row.conclusion ?? null, row.id).run();

  // Sync FTS5 index
  await syncArticleFts(env, row.id, row.title, row.excerpt, row.content);
}

async function getArticleRowById(env: Env, id: string) {
  return env.DB.prepare("SELECT * FROM articles WHERE id = ?").bind(id).first<ArticleRow>();
}

async function getDraftRowById(env: Env, id: string) {
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return undefined;
  }

  return env.DB.prepare("SELECT * FROM article_drafts WHERE id = ?").bind(numericId).first<ClusterDraftRow>();
}

async function articlesList(context: RouteContext): Promise<Response> {
  // Listes du site (limit, summary, category) : copie R2 versionnée, D1 relu seulement pour les articles modifiés.
  const params = [...context.url.searchParams.keys()];
  if (params.every((name) => ["limit", "summary", "category"].includes(name))) {
    try {
      return await catalogListResponse(context);
    } catch (error) {
      console.warn(JSON.stringify({ stage: "catalog_list", event: "fallback_sql", error: error instanceof Error ? error.message : String(error) }));
    }
  }
  return listPublishedArticles(context);
}

const DRAFT_PUBLIC_COLUMNS = "id, title, slug, excerpt, content, tags, category, quality_score, created_at, published_at, image_url, image_alt, image_credit, image_source, image_query, image_prompt, image_kind, content_length, publication_blocked_reason";

function isPublicListRow(row: { status?: string | null; image_url?: string | null; image_kind?: string | null }) {
  return row.status === "published" && Boolean(row.image_url?.trim()) && (allowedPublicImageKinds as readonly string[]).includes(String(row.image_kind ?? ""));
}

function presentListItem(item: unknown, spec: ListSpec) {
  if (!spec.summary) return item;
  const { content, sections, introduction, conclusion, keyTakeaways, ...summary } = item as Record<string, unknown>;
  void sections; void introduction; void conclusion; void keyTakeaways;
  // Le texte est retiré pour alléger la liste : on garde sa durée de lecture (≈ 200 mots par minute).
  const words = typeof content === "string" ? content.trim().split(/\s+/).filter(Boolean).length : 0;
  return { ...summary, reading_time: Math.max(1, Math.ceil(words / 200)) };
}

function catalogEntryFromRow(tbl: "articles" | "article_drafts", row: Record<string, unknown>): ListEntry {
  const item = tbl === "articles" ? mapArticleRowToPublicArticle(row as unknown as ArticleRow) : mapDraftRowToPublicArticle(row as unknown as ClusterDraftRow);
  return { meta: { tbl, id: String(row.id), slug: String((item as { slug?: string }).slug ?? row.slug ?? ""), time: getPublicArticleTime(item), category: normalizeCategorySlug(String(row.category ?? "")) }, item };
}

function catalogDeps(env: Env): CatalogDeps {
  return {
    db: env.DB,
    bucket: env.MEDIA_BUCKET,
    bypassMemory: requestSimulated(env),
    present: presentListItem,
    fullBuild: async (spec) => {
      // COLLATE NOCASE : servi par l'index (status, category COLLATE NOCASE, published_at),
      // au lieu de parcourir toutes les rubriques jusqu'à trouver 500 articles.
      const categoryFilter = spec.category ? " AND category = ? COLLATE NOCASE" : "";
      const bind = (limit: number) => (spec.category ? [spec.category, limit] : [limit]);
      const articleRows = (await env.DB.prepare(`SELECT * FROM articles WHERE status = 'published' AND image_url IS NOT NULL AND image_url != '' AND image_kind IN (${PUBLIC_IMAGE_KIND_SQL})${categoryFilter} ORDER BY published_at DESC LIMIT ?`).bind(...bind(spec.limit)).all<Record<string, unknown>>()).results ?? [];
      const draftRows = (await env.DB.prepare(`SELECT ${DRAFT_PUBLIC_COLUMNS} FROM article_drafts WHERE status = 'published' AND image_url IS NOT NULL AND image_url != '' AND image_kind IN (${PUBLIC_IMAGE_KIND_SQL})${categoryFilter} ORDER BY published_at DESC LIMIT ?`).bind(...bind(spec.limit)).all<Record<string, unknown>>()).results ?? [];
      const bySlug = new Map<string, ListEntry>();
      for (const row of articleRows) { const entry = catalogEntryFromRow("articles", row); bySlug.set(entry.meta.slug, entry); }
      for (const row of draftRows) { const entry = catalogEntryFromRow("article_drafts", row); if (entry.meta.slug && !bySlug.has(entry.meta.slug)) bySlug.set(entry.meta.slug, entry); }
      return [...bySlug.values()];
    },
    loadChanged: async (keys) => {
      const result = new Map<string, ListEntry | null>();
      for (const tbl of ["articles", "article_drafts"] as const) {
        const ids = keys.filter((key) => key.tbl === tbl).map((key) => key.id);
        for (let start = 0; start < ids.length; start += 50) {
          const chunk = ids.slice(start, start + 50);
          const columns = tbl === "articles" ? "*" : `${DRAFT_PUBLIC_COLUMNS}, status`;
          const rows = (await env.DB.prepare(`SELECT ${columns} FROM ${tbl} WHERE id IN (${chunk.map(() => "?").join(",")})`).bind(...chunk).all<Record<string, unknown>>()).results ?? [];
          const found = new Map(rows.map((row) => [String(row.id), row]));
          for (const id of chunk) {
            const row = found.get(id);
            result.set(catalogEntryKey(tbl, id), row && isPublicListRow(row as never) ? catalogEntryFromRow(tbl, row) : null);
          }
        }
      }
      return result;
    },
  };
}

async function catalogListResponse({ env, url }: RouteContext): Promise<Response> {
  const category = url.searchParams.get("category");
  const normalizedCategory = category ? normalizeCategorySlug(category) : undefined;
  if (category && !isAllowedCategory(category) && !isAllowedCategory(normalizedCategory ?? "")) return json([]);
  const limit = limitFromUrl(url, 50);
  const summary = url.searchParams.get("summary") === "1";
  const spec: ListSpec = { key: `list|${normalizedCategory ?? ""}|${limit}|${summary ? 1 : 0}`, category: normalizedCategory, limit, summary };
  const served = await serveList(catalogDeps(env), spec);
  recordCacheEvent(`catalog-${served.source}`);
  return new Response(served.body, { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=30, stale-if-error=86400", "x-bobo-cache": `catalog-${served.source}`, "x-bobo-catalog-version": String(served.version) } });
}

async function searchPublishedArticles({ env, url }: RouteContext): Promise<Response> {
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 120);
  if (query.length < 2) return json([]);
  const limit = Math.min(limitFromUrl(url, 50), 100);
  // Recherche sur la liste publique du catalogue (mémoire, puis copie R2) : une lecture
  // D1 d'une ligne (version) au plus, au lieu de relire tous les articles publiés.
  // 1. Index segmenté de tout le catalogue (R2, gardé en mémoire).
  const index = await loadSearchIndex(env.MEDIA_BUCKET).catch(() => null);
  const fromIndex = index ? searchIndexEntries(index.entries, query, limit) : [];
  if (index?.manifest.complete) return new Response(JSON.stringify(fromIndex), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "x-bobo-cache": "search-index" } });
  // 2. Index encore en construction : complété par la liste des 500 derniers articles.
  const spec: ListSpec = { key: "list||500|1", limit: 500, summary: true };
  const served = await serveList(catalogDeps(env), spec);
  const items = JSON.parse(served.body) as Array<Record<string, unknown>>;
  const merged = new Map<string, Record<string, unknown>>();
  for (const item of [...searchCatalogItems(items, query, limit), ...fromIndex] as Array<Record<string, unknown>>) if (!merged.has(String(item.slug))) merged.set(String(item.slug), item);
  const results = searchCatalogItems([...merged.values()], query, limit);
  return new Response(JSON.stringify(results), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "x-bobo-cache": `search-${index ? "index-partial" : served.source}` } });
}

async function adminArticlesList(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const { env, url } = context;
  await ensureEditorialMediaSchema(env);
  await ensureArticlesSchema(env);
  await ensureGenerationTrackingColumns(env);
  await ensureEditorialGuardColumns(env);

  const category = url.searchParams.get("category");
  const status = url.searchParams.get("status"); // ex: 'published', 'draft', ou null pour tout
  // Vue « sujets sensibles à valider » : tous les brouillons concernés des 7 derniers jours.
  const sensitiveOnly = url.searchParams.get("sensitive") === "1";
  const limit = limitFromUrl(url, sensitiveOnly ? 1000 : 50);

  // --- Table articles ---
  const articleParams: Array<string | number> = [];
  let articleQuery = "SELECT * FROM articles WHERE 1 = 1";
  if (category) {
    articleQuery += " AND LOWER(REPLACE(REPLACE(category,'É','e'),'é','e')) = LOWER(REPLACE(REPLACE(?,'É','e'),'é','e'))";
    articleParams.push(normalizeCategorySlug(category));
  }
  if (status) {
    articleQuery += " AND status = ?";
    articleParams.push(status);
  }
  articleQuery += " ORDER BY COALESCE(published_at, created_at) DESC LIMIT ?";
  articleParams.push(limit);
  const articleRows = sensitiveOnly ? [] : (await env.DB.prepare(articleQuery).bind(...articleParams).all<ArticleRow>()).results ?? [];

  // --- Table article_drafts ---
  const draftParams: Array<string | number> = [];
  let draftQuery = `
    SELECT id, title, slug, excerpt, tags, category, quality_score, status, created_at, published_at,
           image_url, image_alt, image_credit, image_source, image_query, image_prompt, image_kind,
           content_length, publication_blocked_reason, generation_model, generation_attempts,
           failure_reason, last_generation_error, forced_publication, forced_publication_reason,
           sensitive_topic, human_approved_at
    FROM article_drafts WHERE 1 = 1
  `;
  if (category) {
    draftQuery += " AND LOWER(REPLACE(REPLACE(category,'É','e'),'é','e')) = LOWER(REPLACE(REPLACE(?,'É','e'),'é','e'))";
    draftParams.push(normalizeCategorySlug(category));
  }
  if (status) {
    draftQuery += " AND status = ?";
    draftParams.push(status);
  }
  if (sensitiveOnly) draftQuery += " AND status = 'draft' AND created_at >= datetime('now', '-7 days')";
  draftQuery += " ORDER BY COALESCE(published_at, created_at) DESC LIMIT ?";
  draftParams.push(limit);
  const draftRows = (await env.DB.prepare(draftQuery).bind(...draftParams).all<ClusterDraftRow>()).results ?? [];

  // Fusionner par slug, articles ayant priorité.
  const bySlug = new Map<string, unknown>();
  for (const row of articleRows) {
    const article = mapArticleRowToPublicArticle(row);
    bySlug.set(article.slug, article);
  }
  for (const row of draftRows) {
    const article = { ...mapDraftRowToPublicArticle(row), sensitive_approval: sensitiveApproval(row) };
    if (sensitiveOnly && article.sensitive_approval !== "required") continue;
    if (article.slug && !bySlug.has(article.slug)) {
      bySlug.set(article.slug, article);
    }
  }

  const articles = [...bySlug.values()]
    .sort((a, b) => getPublicArticleTime(b) - getPublicArticleTime(a))
    .slice(0, limit);

  return json(articles);
}

/** Mêmes critères que les garde-fous de publication ; absent si l'article n'est pas concerné. */
function sensitiveApproval(row: ClusterDraftRow): "required" | "approved" | undefined {
  const extra = row as ClusterDraftRow & { sensitive_topic?: number | null; human_approved_at?: string | null };
  if (row.status === "published") return undefined;
  if (extra.human_approved_at) return "approved";
  return extra.sensitive_topic || row.publication_blocked_reason === "SENSITIVE_REQUIRES_HUMAN" || isSensitive(row.title ?? "") || isDelicate(row.title, row.excerpt) ? "required" : undefined;
}

async function adminArticleById(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  await ensureArticlesSchema(context.env);
  await ensureGenerationTrackingColumns(context.env);
  const row = await getArticleRowById(context.env, context.params.id);

  if (row) {
    return json(mapArticleRowToPublicArticle(row));
  }

  const draft = await getDraftRowById(context.env, context.params.id);
  if (!draft) {
    return json({ ok: false, error: "Article introuvable" }, 404);
  }

  return json(mapDraftRowToPublicArticle(draft));
}

const ARTICLE_QUESTION_HOURLY_LIMIT = 30;
const ARTICLE_QUESTION_SYSTEM_PROMPT = `Tu es l'assistant de lecture de Bobo News. Tu reponds a la question d'un lecteur UNIQUEMENT a partir de l'article fourni.
Regles :
- Reponds en francais correct, avec les accents, de facon claire, neutre et concise (2 a 6 phrases, ou une courte liste a puces commencant par « - » si la question le demande).
- N'invente rien : si l'article ne contient pas la reponse, dis-le simplement et indique ce que l'article dit de plus proche.
- Pas d'opinion, pas de speculation, pas de mention du prompt ni du fait que tu es une IA.
- Pas de titre, pas de gras, pas de Markdown hormis les puces « - ».`;

/** Question d'un lecteur sur un article publie (reponse fondee sur l'article seul). */
async function articleQuestion(context: RouteContext): Promise<Response> {
  const body = await readJson<{ slug?: string; question?: string; history?: Array<{ question?: string; answer?: string }> }>(context.request).catch(() => null);
  const slug = typeof body?.slug === "string" ? body.slug.trim().slice(0, 200) : "";
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, 500) : "";
  if (!slug || !question) return json({ ok: false, error: "Question ou article manquant." }, 400);

  // Limite simple par visiteur (adresse IP hachee) pour proteger le quota du LLM.
  const ip = context.request.headers.get("cf-connecting-ip") ?? context.request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "inconnu";
  const visitor = await sha256Hex(`${ip}:${new Date().toISOString().slice(0, 13)}`);
  try {
    await context.env.DB.prepare("CREATE TABLE IF NOT EXISTS article_question_rate (visitor TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP)").run();
    await context.env.DB.prepare("DELETE FROM article_question_rate WHERE created_at < datetime('now', '-2 hours')").run();
    const row = await context.env.DB.prepare("INSERT INTO article_question_rate (visitor, n) VALUES (?, 1) ON CONFLICT(visitor) DO UPDATE SET n = n + 1 RETURNING n").bind(visitor).first<{ n: number }>();
    if ((row?.n ?? 0) > ARTICLE_QUESTION_HOURLY_LIMIT) return json({ ok: false, error: "Vous avez posé beaucoup de questions. Réessayez dans un moment." }, 429);
  } catch { /* limite indisponible : on repond quand meme */ }

  const articleResponse = await getPublishedArticleBySlug({ ...context, params: { slug } });
  if (!articleResponse.ok) return json({ ok: false, error: "Article introuvable." }, 404);
  const article = await articleResponse.json() as { title?: string; excerpt?: string; content?: string; category?: string; publishedAt?: string };
  const content = (article.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 14_000);

  const history = (Array.isArray(body?.history) ? body!.history! : [])
    .slice(-3)
    .filter((turn) => typeof turn?.question === "string" && typeof turn?.answer === "string")
    .map((turn) => `Lecteur : ${turn.question!.slice(0, 300)}\nAssistant : ${turn.answer!.slice(0, 600)}`)
    .join("\n\n");

  // Les questions suggerees reviennent souvent : la reponse est gardee 7 jours
  // (sans historique) pour ne pas consommer l'allocation IA a chaque clic.
  const cacheKey = history ? null : await sha256Hex(`${slug}:${question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()}`);
  if (cacheKey) {
    try {
      await context.env.DB.prepare("CREATE TABLE IF NOT EXISTS article_answer_cache (key TEXT PRIMARY KEY, answer TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP)").run();
      const cached = await context.env.DB.prepare("SELECT answer FROM article_answer_cache WHERE key = ? AND created_at >= datetime('now', '-7 days')").bind(cacheKey).first<{ answer: string }>();
      if (cached?.answer) return json({ ok: true, answer: cached.answer, cached: true });
    } catch { /* cache facultatif */ }
  }

  try {
    const result = await openRouterChat(context.env, {
      systemPrompt: ARTICLE_QUESTION_SYSTEM_PROMPT,
      userPrompt: `Titre : ${article.title ?? ""}\nRubrique : ${article.category ?? ""}\nPublie le : ${article.publishedAt ?? ""}\nChapo : ${article.excerpt ?? ""}\n\nArticle :\n${content}${history ? `\n\nEchanges precedents :\n${history}` : ""}\n\nQuestion du lecteur : ${question}`,
      temperature: 0.2,
      maxTokens: 700,
      timeoutMs: 25_000,
      stage: "article_question",
      ref: slug,
    });
    const answer = result.text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "").trim();
    if (!answer) throw new Error("reponse vide");
    if (cacheKey) {
      await context.env.DB.prepare("INSERT OR REPLACE INTO article_answer_cache (key, answer) VALUES (?, ?)").bind(cacheKey, answer).run().catch(() => undefined);
    }
    return json({ ok: true, answer });
  } catch {
    return json({ ok: false, error: "L'assistant est momentanément indisponible. Réessayez dans un instant." }, 503);
  }
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

async function articlesBySlug(context: RouteContext): Promise<Response> {
  return getPublishedArticleBySlug(context);
}

async function articlesByCategory(context: RouteContext): Promise<Response> {
  const nextUrl = new URL(context.url.toString());
  nextUrl.searchParams.set("category", normalizeCategorySlug(context.params.category));
  return articlesList({ ...context, url: nextUrl });
}

async function articlesById(context: RouteContext): Promise<Response> {
  const { env, params } = context;
  await ensureArticlesSchema(env);
  const row = await getArticleRowById(env, params.id);

  if (!row) {
    return json({ error: "Article not found" }, 404);
  }

  const isAdmin = requireAdmin(context.request, context.env);

  if (row.status !== "published" && !isAdmin) {
    return json({ error: "Article not found" }, 404);
  }

  // Quality check for non-admin request
  if (!isAdmin) {
      const contentLength = (row.content ?? "").trim().length;
          const isPublicValid =
                row.status === "published" &&
                      contentLength >= MIN_PUBLISHED_ARTICLE_CHARACTERS &&
                            hasConformPublicImage(row.image_url, normalizeImageKindValue(row.image_kind, Boolean(row.image_url)));

                                if (!isPublicValid) {
                                      return json({ error: "Article not found or does not meet quality requirements" }, 404);
                                          }
                                            }
  
  return json(mapArticleRowToPublicArticle(row));
}

async function createArticleHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  await ensureArticlesSchema(context.env);
  const body = await readJson<ArticleWriteBody>(context.request);

  if (!strValue(body.title) || !strValue(body.excerpt) || !strValue(body.content) || !strValue(body.category)) {
    return json({ ok: false, error: "Champs requis manquants : title, excerpt, content, category." }, 400);
  }

  const row = mapArticleInputToRow(body);
  await upsertArticleRow(context.env, row);
  return json({ ok: true, article: mapArticleRowToPublicArticle(row) }, 201);
}

async function updateArticleHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  await ensureArticlesSchema(context.env);
  await ensureGenerationTrackingColumns(context.env);
  const existing = await getArticleRowById(context.env, context.params.id);

  if (!existing) {
    const draft = await getDraftRowById(context.env, context.params.id);
    if (!draft) {
      return json({ ok: false, error: "Article introuvable" }, 404);
    }

    const body = await readJson<ArticleWriteBody>(context.request);
    const title = strValue(body.title) ?? draft.title ?? "";
    const content = strValue(body.content) ?? draft.content ?? "";
    const excerpt = strValue(body.excerpt) ?? draft.excerpt ?? "";
    const status = normalizeArticleStatusValue(strValue(body.status) ?? draft.status);
    const imageUrl = strValue(body.imageUrl) ?? draft.image_url ?? null;
    const imageKind = normalizeImageKindValue(strValue(body.imageKind) ?? draft.image_kind, Boolean(imageUrl));
    const score = numberFromUnknown(body.score) ?? draft.quality_score ?? null;
    const slug = strValue(body.slug) ?? draft.slug ?? articleSlugify(title);
    const category = normalizeCategorySlug(strValue(body.category) ?? draft.category);
    const report = buildArticlePublicationReport({ title, slug, excerpt, category, content, imageUrl, imageKind, score });
    // Première publication : le nouveau texte est enregistré en brouillon, vérifié, puis publié.
    const firstPublication = status === "published" && draft.status !== "published" && report.valid;
    const finalStatus = status === "published" && (!report.valid || firstPublication) ? "draft" : status;

    await context.env.DB.prepare(`
      UPDATE article_drafts
      SET title = ?, slug = ?, excerpt = ?, content = ?, category = ?, quality_score = ?,
          status = ?, image_url = ?, image_alt = ?, image_credit = ?, image_source = ?,
          image_kind = ?, content_length = ?, publication_blocked_reason = ?,
          published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, CURRENT_TIMESTAMP) ELSE published_at END,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      title,
      slug,
      excerpt,
      content,
      category,
      score,
      finalStatus,
      imageUrl,
      strValue(body.imageAlt) ?? draft.image_alt ?? null,
      strValue(body.imageCredit) ?? draft.image_credit ?? null,
      strValue(body.imageSource) ?? draft.image_source ?? null,
      imageKind,
      content.trim().length,
      report.valid ? null : report.reasons.join(", "),
      finalStatus,
      Number(draft.id),
    ).run();
    if (firstPublication) {
      const held = await factCheckRefusal(context.env, null, draft);
      if (held) return held;
      await context.env.DB.prepare("UPDATE article_drafts SET status = 'published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP), publication_blocked_reason = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(Number(draft.id)).run();
    }

    const updated = await getDraftRowById(context.env, context.params.id);
    return json({ ok: true, article: updated ? mapDraftRowToPublicArticle(updated) : { id: draft.id } });
  }

  const body = await readJson<ArticleWriteBody>(context.request);
  const row = mapArticleInputToRow({ ...body, id: existing.id }, existing);
  await upsertArticleRow(context.env, row);
  return json({ ok: true, article: mapArticleRowToPublicArticle(row) });
}

/**
 * Regle bloquante de publication pour la table canonique `articles`.
 * Un article de moins de 10 000 caracteres ne peut pas passer en `published`.
 * La zone image reste toujours visible cote public grace au fallback editorial,
 * donc seule la longueur est bloquante ici.
 */
async function setArticleStatusHandler(context: RouteContext, status: (typeof allowedArticleStatuses)[number]): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  await ensureArticlesSchema(context.env);
  await ensureGenerationTrackingColumns(context.env);
  await ensurePublicationStatusColumns(context.env);
  const existing = await getArticleRowById(context.env, context.params.id);
  const draft = existing ? undefined : await getDraftRowById(context.env, context.params.id);

  if (!existing && !draft) {
    return json({ ok: false, error: "Article introuvable" }, 404);
  }

  if (status === "published") {
    const held = await factCheckRefusal(context.env, existing, draft);
    if (held) return held;
    const report = existing
      ? buildArticlePublicationReport({
        title: existing.title,
        slug: existing.slug,
        excerpt: existing.excerpt,
        category: existing.category,
        content: existing.content,
        imageUrl: existing.image_url,
        imageKind: normalizeImageKindValue(existing.image_kind, Boolean(existing.image_url)),
        score: existing.score,
      })
      : buildArticlePublicationReport({
        title: draft?.title,
        slug: draft?.slug,
        excerpt: draft?.excerpt,
        category: draft?.category,
        content: draft?.content,
        imageUrl: draft?.image_url,
        imageKind: normalizeImageKindValue(draft?.image_kind, Boolean(draft?.image_url)),
        score: draft?.quality_score,
      });

    if (!report.valid) {
      if (existing) {
        await context.env.DB.prepare("UPDATE articles SET publication_blocked_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
          .bind(report.reasons.join(", "), existing.id)
          .run();
      } else if (draft) {
        await context.env.DB.prepare("UPDATE article_drafts SET publication_blocked_reason = ?, content_length = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
          .bind(report.reasons.join(", "), report.contentLength, Number(draft.id))
          .run();
      }

      return json(
        {
          ok: false,
          error: "ARTICLE_NOT_CONFORM",
          message: `Publication impossible : ${report.reasons.join(", ")}.`,
          reasons: report.reasons,
          currentLength: report.contentLength,
          requiredLength: MIN_PUBLISHED_ARTICLE_CHARACTERS,
          report,
        },
        400,
      );
    }
  }

  const now = new Date().toISOString();
  if (existing) {
    const publishedAt = status === "published" ? existing.published_at ?? now : existing.published_at ?? null;

    await context.env.DB
      .prepare("UPDATE articles SET status = ?, published_at = ?, publication_blocked_reason = CASE WHEN ? = 'published' THEN NULL ELSE publication_blocked_reason END, updated_at = ? WHERE id = ?")
      .bind(status, publishedAt, status, now, existing.id)
      .run();

    // Publication is deliberately side-effect free for media. Image search is
    // reserved for the dedicated backend job/backfill endpoint.

    return json({ ok: true, id: existing.id, status });
  }

  const publishedAt = status === "published" ? draft!.published_at ?? now : draft!.published_at ?? null;
  await context.env.DB
    .prepare("UPDATE article_drafts SET status = ?, published_at = ?, publication_blocked_reason = CASE WHEN ? = 'published' THEN NULL ELSE publication_blocked_reason END, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .bind(status, publishedAt, status, Number(draft!.id))
    .run();

  return json({ ok: true, id: draft!.id, status });
}

async function importArticlesHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  await ensureArticlesSchema(context.env);
  const body = await readJson<{ articles?: ArticleWriteBody[] } | ArticleWriteBody[]>(context.request);
  const list = Array.isArray(body) ? body : Array.isArray(body?.articles) ? body.articles : [];

  if (!list.length) {
    return json({ ok: false, error: "Aucun article fourni." }, 400);
  }

  let imported = 0;
  let skipped = 0;

  for (const item of list) {
    if (!strValue(item.title) || !strValue(item.content) || !strValue(item.category)) {
      skipped += 1;
      continue;
    }

    const slug = strValue(item.slug) ?? articleSlugify(strValue(item.title) ?? "");
    const existing = await context.env.DB.prepare("SELECT * FROM articles WHERE slug = ?").bind(slug).first<ArticleRow>();
    const row = mapArticleInputToRow({ ...item, slug }, existing ?? undefined);
    await upsertArticleRow(context.env, row);
    imported += 1;
  }

  return json({ ok: true, imported, skipped });
}

/** Fait central non confirmé : aucun bouton ne publie l'article avant une approbation explicite. */
async function factCheckRefusal(env: Env, existing?: { id: string; status?: string | null } | null, draft?: { id?: number | string; status?: string | null } | null, forced = false): Promise<Response | null> {
  if ((existing ?? draft)?.status === "published") return null;
  const hold = existing ? await isHeldForFactCheck(env.DB, String(existing.id)) ? "FACT_CHECK_REQUIRED" : null : await publicationFactHold(env, Number(draft?.id));
  if (!hold) return null;
  if (hold === "FACT_CHECK_PENDING") {
    // Contrôle en panne : « forcer la publication » reste possible, avec son motif enregistré.
    if (forced) return null;
    return json({ ok: false, error: hold, message: "La vérification des faits est momentanément indisponible. Réessayez dans quelques minutes, ou forcez la publication sous votre responsabilité." }, 409);
  }
  if (draft) await env.DB.prepare("UPDATE article_drafts SET publication_blocked_reason = ? WHERE id = ? AND status <> 'published'").bind(hold, Number(draft.id)).run();
  return json({ ok: false, error: "FACT_CHECK_REQUIRED", message: "Publication impossible : le fait central n’est confirmé par aucune source. Vérifiez-le, puis approuvez l’article dans « Illustrations IA »." }, 409);
}

function publishArticleHandler(context: RouteContext) {
  return setArticleStatusHandler(context, "published");
}

async function forcePublishArticleHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  await ensureArticlesSchema(context.env);
  await ensureGenerationTrackingColumns(context.env);
  await ensurePublicationStatusColumns(context.env);

  const body = await readJson<{ reason?: string }>(context.request);
  const reason = strValue(body.reason) ?? "Publication forcee depuis le back-office.";
  const now = new Date().toISOString();
  const existing = await getArticleRowById(context.env, context.params.id);

  if (existing) {
    const held = await factCheckRefusal(context.env, existing);
    if (held) return held;
    await context.env.DB.prepare(`
      UPDATE articles
      SET status = 'published', published_at = COALESCE(published_at, ?), updated_at = ?,
          forced_publication = 1, forced_publication_reason = ?,
          publication_blocked_reason = NULL
      WHERE id = ?
    `).bind(now, now, reason, existing.id).run();

    console.warn(JSON.stringify({ event: "forced_publication", sourceTable: "articles", id: existing.id, slug: existing.slug, reason }));
    return json({ ok: true, id: existing.id, status: "published", forcedPublication: true, reason });
  }

  const draft = await getDraftRowById(context.env, context.params.id);
  if (!draft) {
    return json({ ok: false, error: "Article introuvable" }, 404);
  }
  const held = await factCheckRefusal(context.env, null, draft, true);
  if (held) return held;

  await context.env.DB.prepare(`
    UPDATE article_drafts
    SET status = 'published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP,
        forced_publication = 1, forced_publication_reason = ?,
        publication_blocked_reason = NULL
    WHERE id = ?
  `).bind(reason, Number(draft.id)).run();

  console.warn(JSON.stringify({ event: "forced_publication", sourceTable: "article_drafts", id: draft.id, slug: draft.slug, reason }));
  return json({ ok: true, id: draft.id, status: "published", forcedPublication: true, reason });
}

function unpublishArticleHandler(context: RouteContext) {
  return setArticleStatusHandler(context, "draft");
}

function archiveArticleHandler(context: RouteContext) {
  return setArticleStatusHandler(context, "archived");
}

async function ensurePublicationStatusColumns(env: Env) {
  const articleCols = await getTableColumns(env, "articles");
  await ensureColumn(env, "articles", articleCols, "publication_blocked_reason", "TEXT");
  await ensureColumn(env, "articles", articleCols, "forced_publication", "INTEGER DEFAULT 0");
  await ensureColumn(env, "articles", articleCols, "forced_publication_reason", "TEXT");

  const draftCols = await getTableColumns(env, "article_drafts");
  await ensureColumn(env, "article_drafts", draftCols, "publication_blocked_reason", "TEXT");
  await ensureColumn(env, "article_drafts", draftCols, "forced_publication", "INTEGER DEFAULT 0");
  await ensureColumn(env, "article_drafts", draftCols, "forced_publication_reason", "TEXT");
}

function buildArticlePublicationReport(article: {
  title?: string | null;
  slug?: string | null;
  excerpt?: string | null;
  category?: string | null;
  content?: string | null;
  imageUrl?: string | null;
  imageKind?: string | null;
  score?: number | null;
}) {
  const reasons: string[] = [];
  const contentLength = (article.content ?? "").trim().length;
  const imageStatus = getPublicationImageStatus(article.imageUrl, article.imageKind);
  const score = article.score ?? 0;

  if (!article.title?.trim()) reasons.push("titre manquant");
  if (!article.slug?.trim()) reasons.push("slug manquant");
  if (article.slug?.trim() && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug.trim())) reasons.push("slug invalide");
  if (!article.category?.trim()) reasons.push("categorie invalide");
  if (!article.excerpt?.trim()) reasons.push("resume manquant");
  if (contentLength < MIN_PUBLISHED_ARTICLE_CHARACTERS) reasons.push("contenu trop court");
  if (imageStatus !== "conforme") reasons.push(`image ${imageStatus}`);

  return {
    valid: reasons.length === 0,
    reasons,
    contentLength,
    score,
    imageStatus,
  };
}

function getPublicationImageStatus(imageUrl?: string | null, imageKind?: string | null) {
  if (!imageUrl || imageUrl.trim() === "") return "manquante";
  if (imageKind === "fallback") return "fallback";
  if (imageKind === "stock") return "stock";
  if (!allowedPublicImageKinds.includes((imageKind ?? "") as (typeof allowedPublicImageKinds)[number])) return "non conforme";
  return "conforme";
}

async function adminEditorialStatus(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  await ensureEditorialMediaSchema(context.env);

  const [totalDrafts, publishedDrafts, draftDrafts, articlesCount, publishedArticles] = await Promise.all([
    context.env.DB.prepare("SELECT COUNT(*) AS count FROM article_drafts").first<{ count: number }>(),
    context.env.DB.prepare("SELECT COUNT(*) AS count FROM article_drafts WHERE status = 'published'").first<{ count: number }>(),
    context.env.DB.prepare("SELECT COUNT(*) AS count FROM article_drafts WHERE status = 'draft'").first<{ count: number }>(),
    context.env.DB.prepare("SELECT COUNT(*) AS count FROM articles").first<{ count: number }>(),
    context.env.DB.prepare("SELECT COUNT(*) AS count FROM articles WHERE status = 'published'").first<{ count: number }>(),
  ]);

  const [blockedReasons, categoryCounts, closestToConforming] = await Promise.all([
    context.env.DB.prepare(`
      SELECT publication_blocked_reason, COUNT(*) AS count
      FROM article_drafts WHERE status = 'draft'
      GROUP BY publication_blocked_reason
      ORDER BY count DESC
    `).all<{ publication_blocked_reason?: string; count?: number }>(),
    context.env.DB.prepare(`
      SELECT category, COUNT(*) AS total,
        SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft
      FROM article_drafts
      GROUP BY category
      ORDER BY total DESC
    `).all(),
    context.env.DB.prepare(`
      SELECT id, title, slug, category, content_length, quality_score, publication_blocked_reason, created_at
      FROM article_drafts
      WHERE status = 'draft'
      ORDER BY content_length DESC
      LIMIT 10
    `).all(),
  ]);

  return json({
    ok: true,
    target: { daily: 15 },
    drafts: {
      total: totalDrafts?.count ?? 0,
      published: publishedDrafts?.count ?? 0,
      draft: draftDrafts?.count ?? 0,
    },
    articles: {
      total: articlesCount?.count ?? 0,
      published: publishedArticles?.count ?? 0,
    },
    blockedReasons: (blockedReasons.results ?? []).map((r) => ({
      reason: r.publication_blocked_reason ?? "Aucune raison",
      count: r.count ?? 0,
    })),
    categoryCounts: categoryCounts.results ?? [],
    closestToConforming: closestToConforming.results ?? [],
  });
}

async function adminPostToday(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const body = await readJson<{
    date?: string;
    targetPerCategory?: number;
    dryRun?: boolean;
    forceGenerate?: boolean;
    forceImageResolve?: boolean;
    publishIfValid?: boolean;
  }>(context.request);

  // La génération en file était suivie d'une lecture immédiate des drafts :
  // le consumer n'avait pas encore eu le temps de les créer, ce qui laissait
  // le rapport et la publication incomplets. Le parcours central génère,
  // répare, valide et publie dans le même appel.
  const result = await runGenerateMissing(context.env, {
    date: body.date,
    targetPerCategory: body.targetPerCategory ?? 2,
    dryRun: body.dryRun !== false,
    forceGenerate: body.forceGenerate !== false,
    forceImageResolve: body.forceImageResolve !== false,
    publishIfValid: body.publishIfValid !== false,
  });

  return json({ ...result, workflow: "synchronous" });

  /* Legacy queue-based implementation kept below temporarily for reference.
   * It is unreachable because it could publish before queued drafts existed.
   */
  /*
  const dryRun = body.dryRun !== false;
  const forceGenerate = body.forceGenerate === true;
  const forceImageResolve = body.forceImageResolve === true;
  const targetPerCategory = 5;

  await ensureEditorialMediaSchema(context.env);
  const env = context.env;

  const generationSummary: Array<{ category: string; generated?: number; failed?: number; queued?: number; missing?: number; note?: string }> = [];
  const imageResolved: number[] = [];

  // --- Step 1: Generate drafts for empty/low categories ---
  if (forceGenerate) {
    const publishedCounts = await env.DB.prepare(`
      SELECT category, COUNT(*) as count FROM article_drafts
      WHERE status = 'published' AND LENGTH(content) >= ? AND image_url IS NOT NULL AND image_url != '' AND image_kind IN (${PUBLIC_IMAGE_KIND_SQL})
      GROUP BY category
    `).bind(Number(MIN_PUBLISHED_ARTICLE_CHARACTERS)).all<{ category: string; count: number }>();

    const publishedByCategory = new Map<string, number>();
    for (const row of (publishedCounts.results ?? [])) {
      publishedByCategory.set(row.category, row.count);
    }

    for (const category of allowedCategories) {
      const current = publishedByCategory.get(category) ?? 0;
      const missing = Math.max(0, targetPerCategory - current);
      if (missing === 0) {
        generationSummary.push({ category, generated: 0, failed: 0, note: "already_full" });
        continue;
      }

      const clusters = await env.DB.prepare(`
        SELECT c.id FROM clusters c
        LEFT JOIN article_drafts d ON d.cluster_id = c.id AND d.status = 'published' AND LENGTH(d.content) >= ? AND d.image_url IS NOT NULL AND d.image_url != '' AND d.image_kind IN (${PUBLIC_IMAGE_KIND_SQL})
        WHERE c.category = ? AND (d.id IS NULL OR d.id IS NOT NULL AND d.status != 'published')
        ORDER BY c.score DESC, c.created_at DESC
        LIMIT ?
      `).bind(Number(MIN_PUBLISHED_ARTICLE_CHARACTERS), category, Math.min(missing + 2, 5)).all<{ id: number }>();

      let queued = 0;
      for (const cluster of (clusters.results ?? [])) {
        try {
          await enqueue(env, { type: "draft", cluster_id: cluster.id, force: true, created_at: new Date().toISOString() } satisfies QueueJob);
          queued++;
        } catch (error) {
          console.error(`[post-today] Queue send failed for cluster ${cluster.id}`, error);
        }
      }

      generationSummary.push({ category, queued, missing });
    }
  }

  // --- Step 2: Re-resolve images for drafts with invalid image kinds ---
  if (forceImageResolve) {
    const invalidImageDrafts = await env.DB.prepare(`
      SELECT d.*, c.id AS cluster_id_ref FROM article_drafts d
      LEFT JOIN clusters c ON c.id = d.cluster_id
      WHERE d.status = 'draft'
        AND LENGTH(d.content) >= ?
        AND (d.image_kind IS NULL OR d.image_kind = '' OR d.image_kind NOT IN (${PUBLIC_IMAGE_KIND_SQL}))
      ORDER BY d.created_at DESC LIMIT 10
    `).bind(Number(MIN_PUBLISHED_ARTICLE_CHARACTERS)).all<ClusterDraftRow & { cluster_id_ref?: number }>();

    for (const draft of (invalidImageDrafts.results ?? [])) {
      try {
        const clusterId = draft.cluster_id ?? draft.cluster_id_ref;
        let sourceUrl: string | undefined;
        let sourceName: string | undefined;
        let rssImage: { url: string; alt?: string; source?: string; kind?: string } | undefined;

        if (clusterId) {
          const items = await getClusterSourceItems(env, clusterId);
          const firstWithUrl = items.find(i => i.url);
          if (firstWithUrl) sourceUrl = firstWithUrl.url;
          const firstWithSourceName = items.find(i => i.source_name?.trim());
          if (firstWithSourceName) sourceName = firstWithSourceName.source_name?.trim();
          const firstWithValidImage = items.find(i => {
            if (!i.image_url) return false;
            if (!/\.(jpe?g|png|webp|gif|avif)/i.test(i.image_url)) return false;
            if (/logo|favicon|apple-touch-icon|icon-?\d+|sprite|badge|avatar|profile|author/i.test(i.image_url)) return false;
            return true;
          });
          if (firstWithValidImage) {
            rssImage = {
              url: firstWithValidImage.image_url!,
              alt: firstWithValidImage.image_alt,
              source: firstWithValidImage.source_name,
              kind: "source",
            };
          }
        }

        let bestUrl: string | undefined;
        let bestAlt: string | undefined;
        let bestSource: string | undefined;
        let bestKind: string | undefined;

        // Priority 1: RSS image from raw_items
        if (rssImage) {
          bestUrl = rssImage.url;
          bestAlt = rssImage.alt;
          bestSource = rssImage.source || "RSS";
          bestKind = rssImage.kind || "source";
        }

        // Priority 2: OpenGraph from source URL
        if (!bestUrl && sourceUrl) {
          try {
            const ogResp = await fetch(sourceUrl, { signal: AbortSignal.timeout(5000) });
            const ogHtml = await ogResp.text();
            const ogMatch = ogHtml.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
            if (ogMatch?.[1]) {
              const ogUrl = ogMatch[1].replace(/^http:/i, "https:");
              if (/\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i.test(ogUrl)) {
                bestUrl = ogUrl;
                bestAlt = ogHtml.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i)?.[1];
                bestSource = "opengraph";
                bestKind = "opengraph";
              }
            }
          } catch { // continue
        }

        // Priority 3: resolver from scratch (without existing image_url)
        if (!bestUrl) {
          const { resolveBestArticleImage } = await import("./media/image-resolver");
          const resolution = await resolveBestArticleImage({
            title: draft.title || "",
            category: draft.category || "",
            tags: parseJsonField<string[]>(draft.tags, []),
            slug: draft.slug || "",
            sourceUrl,
            sourceName,
            excerpt: draft.excerpt || undefined,
          }, env);

          if (resolution.imageUrl && allowedPublicImageKinds.includes(resolution.imageKind as (typeof allowedPublicImageKinds)[number])) {
            bestUrl = resolution.imageUrl;
            bestAlt = resolution.imageAlt;
            bestSource = resolution.imageSource ?? undefined;
            bestKind = resolution.imageKind;
          }
        }

        if (bestUrl) {
          await env.DB.prepare(`
            UPDATE article_drafts SET image_url = ?, image_alt = ?, image_credit = NULL, image_source = ?, image_kind = ? WHERE id = ?
          `).bind(bestUrl, bestAlt ?? null, bestSource ?? null, bestKind ?? "source", draft.id).run();
          imageResolved.push(Number(draft.id));
        }
      } catch (error) {
        console.error(`[post-today] Image resolution failed for draft ${draft.id}`, error);
      }
    }
  }

  // --- Step 3: Enrich short drafts close to conforming ---
  const enriched: number[] = [];
  if (forceGenerate) {
    const shortDrafts = await env.DB.prepare(`
      SELECT * FROM article_drafts
      WHERE status = 'draft' AND LENGTH(content) >= 8000 AND LENGTH(content) < ? AND quality_score = 45
      ORDER BY LENGTH(content) DESC LIMIT 1
    `).bind(Number(MIN_PUBLISHED_ARTICLE_CHARACTERS)).all<ClusterDraftRow>();

    for (const draft of (shortDrafts.results ?? [])) {
      try {
        const result = await enrichDraftContent(env, draft);
        if (result.ok && result.content) {
          const newLength = result.content.trim().length;
          if (newLength >= MIN_PUBLISHED_ARTICLE_CHARACTERS) {
            await env.DB.prepare(`
              UPDATE article_drafts SET content = ?, content_length = ?, quality_score = ?, publication_blocked_reason = NULL WHERE id = ?
            `).bind(result.content, newLength, result.qualityScore ?? 70, draft.id).run();
            enriched.push(Number(draft.id));
          }
        }
      } catch (error) {
        console.error(`[post-today] Enrich failed for draft ${draft.id}`, error);
      }
    }
  }

  // --- Step 4: Validate and publish ---
  const drafts = await env.DB.prepare(
    "SELECT * FROM article_drafts WHERE status = 'draft' ORDER BY created_at DESC LIMIT 100"
  ).all<ClusterDraftRow>();

  let wouldPublish = 0;
  let blocked = 0;
  const details: Array<Record<string, unknown>> = [];

  for (const draft of (drafts.results ?? [])) {
    const validation = await validateDraftForPublication(env, draft);
    if (validation.ok) {
      wouldPublish++;
      details.push({
        id: draft.id,
        title: draft.title,
        slug: draft.slug,
        category: draft.category,
        content_length: validation.contentLength,
        image_kind: draft.image_kind,
        status: dryRun ? "would_publish" : "published",
      });
      if (!dryRun) {
        const update = await env.DB.prepare(
          "UPDATE article_drafts SET status = 'published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP), publication_blocked_reason = NULL WHERE id = ? AND status <> 'published'"
        ).bind(draft.id).run();
        if (update.meta?.changes) publicationCommitted();
      }
    } else {
      blocked++;
      details.push({
        id: draft.id,
        title: draft.title,
        slug: draft.slug,
        category: draft.category,
        blocked_reason: validation.reason,
        content_length: validation.contentLength,
        status: "blocked",
      });
    }
  }

  return json({
    ok: true,
    dryRun,
    forceGenerate,
    forceImageResolve,
    generation: generationSummary.length > 0 ? generationSummary : undefined,
    imageResolved: imageResolved.length > 0 ? imageResolved : undefined,
    enriched: enriched.length > 0 ? enriched : undefined,
    summary: {
      total: (drafts.results ?? []).length,
      wouldPublish,
      blocked,
    },
    details,
  });
  */
}

/** Doit rester égal à MIN_PUBLIC_ARTICLE_LENGTH (apps/web/src/lib/editorial-rules.ts). */
const PUBLIC_MIN_ARTICLE_CHARS = 5000;

async function adminArticleStats({ request, env }: RouteContext): Promise<Response> {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureEditorialMediaSchema(env);
  await ensureArticlesSchema(env);
  await ensureGenerationTrackingColumns(env);
  const [articles, drafts, upcoming] = await Promise.all([
    env.DB.prepare("SELECT status, COUNT(*) AS count, SUM(CASE WHEN image_url IS NULL OR image_url = '' THEN 1 ELSE 0 END) AS missing_images, SUM(CASE WHEN failure_code IS NOT NULL OR publication_blocked_reason IS NOT NULL THEN 1 ELSE 0 END) AS errors FROM articles GROUP BY status").all<{ status: string; count: number; missing_images: number; errors: number }>(),
    env.DB.prepare("SELECT status, COUNT(*) AS count, SUM(CASE WHEN image_url IS NULL OR image_url = '' THEN 1 ELSE 0 END) AS missing_images, SUM(CASE WHEN failure_reason IS NOT NULL OR publication_blocked_reason IS NOT NULL THEN 1 ELSE 0 END) AS errors FROM article_drafts GROUP BY status").all<{ status: string; count: number; missing_images: number; errors: number }>(),
    env.DB.prepare("SELECT id, title, category, scheduled_at FROM articles WHERE status = 'scheduled' ORDER BY scheduled_at LIMIT 8").all<{ id: string; title: string; category: string; scheduled_at: string | null }>(),
  ]);
  // Qualité de TOUS les articles publiés, calculée en SQL : l'admin n'a plus
  // besoin de télécharger le texte complet des articles pour la compter.
  const quality = await env.DB.prepare(`SELECT
      SUM(CASE WHEN LENGTH(TRIM(COALESCE(content, ''))) < ${PUBLIC_MIN_ARTICLE_CHARS} THEN 1 ELSE 0 END) AS too_short,
      SUM(CASE WHEN image_kind = 'stock' THEN 1 ELSE 0 END) AS stock,
      SUM(CASE WHEN image_kind = 'fallback' THEN 1 ELSE 0 END) AS fallback,
      SUM(CASE WHEN image_url IS NULL OR TRIM(image_url) = '' THEN 1 ELSE 0 END) AS missing,
      SUM(CASE WHEN LENGTH(TRIM(COALESCE(content, ''))) >= ${PUBLIC_MIN_ARTICLE_CHARS}
        AND image_url IS NOT NULL AND TRIM(image_url) <> ''
        AND TRIM(COALESCE(title, '')) <> '' AND TRIM(COALESCE(excerpt, '')) <> '' AND TRIM(COALESCE(slug, '')) <> ''
        AND category IN (${CATEGORY_IDS.map((c) => `'${c}'`).join(",")})
        AND image_kind IN ('specific','source','opengraph','wikimedia','pexels','unsplash','serper','openverse','stock','fallback')
        THEN 1 ELSE 0 END) AS conforming
    FROM articles WHERE status = 'published'`).first<{ too_short: number | null; stock: number | null; fallback: number | null; missing: number | null; conforming: number | null }>();
  const counts = { published: 0, drafts: 0, scheduled: 0, errors: 0, missingImages: 0, total: 0 };
  for (const row of [...(articles.results ?? []), ...(drafts.results ?? [])]) {
    counts.total += row.count;
    if (row.status === "published") counts.published += row.count;
    if (row.status === "draft" || row.status === "review") counts.drafts += row.count;
    if (row.status === "scheduled") counts.scheduled += row.count;
    counts.errors += row.errors ?? 0;
    if (row.status === "published") counts.missingImages += row.missing_images ?? 0;
  }
  const publishedArticles = (articles.results ?? []).find((row) => row.status === "published")?.count ?? 0;
  const conforming = quality?.conforming ?? 0;
  return json({
    ...counts,
    upcoming: upcoming.results ?? [],
    quality: {
      publishedArticles,
      conforming,
      blocked: Math.max(0, publishedArticles - conforming),
      tooShort: quality?.too_short ?? 0,
      stockImage: quality?.stock ?? 0,
      fallbackImage: quality?.fallback ?? 0,
      missingImage: quality?.missing ?? 0,
    },
  });
}

async function adminPublishConformant(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const result = await autoPublishConformantDrafts(context.env, 2000);
  if (result.published > 0) await logAgent(context.env, "publication", "success", `${result.published} brouillon(s) prêt(s) publié(s) depuis l'administration`);
  return json({ ok: true, ...result, workflow: "synchronous" });
}

function isFreshFeedItem(publishedAt?: string | null) {
  if (!publishedAt) return false;
  const timestamp = Date.parse(publishedAt);
  if (!Number.isFinite(timestamp)) return false;
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000;
  return timestamp >= now - maxAge && timestamp <= now;
}

async function resolveArticleImageHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureArticlesSchema(context.env);
  await ensureMediaLibrarySchema(context.env);
  // ?draft=1 : même recherche pour un brouillon (table article_drafts).
  const isDraft = context.url.searchParams.get("draft") === "1";
  const table = isDraft ? "article_drafts" : "articles";
  if (isDraft) await ensureEditorialMediaSchema(context.env);
  await ensureEditorialGuardColumns(context.env);
  const article = await context.env.DB.prepare(`SELECT id, title, category, image_url, image_alt, featured_image_media_id, featured_image_locked FROM ${table} WHERE id = ?`).bind(context.params.id).first<any>();
  if (!article) return json({ ok: false, error: "ARTICLE_NOT_FOUND" }, 404);
  const { resolveAndPersistArticleImage } = await import("./media/article-image-pipeline");
  const result = await resolveAndPersistArticleImage(context.env, article, table, { forceSearch: context.url.searchParams.get("force") === "1" });
  return json({ ok: true, articleId: article.id, ...result });
}

async function lockArticleImageHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureArticlesSchema(context.env);
  await ensureMediaLibrarySchema(context.env);
  const result = await context.env.DB.prepare("UPDATE articles SET featured_image_locked = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(context.params.id).run();
  if (!result.meta.changes && !await setImageLock(context.env.DB, Number(context.params.id) || 0, true)) return json({ ok: false, error: "Article introuvable" }, 404);
  return json({ ok: true, articleId: context.params.id, locked: true });
}

async function unlockArticleImageHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureArticlesSchema(context.env);
  await ensureMediaLibrarySchema(context.env);
  const result = await context.env.DB.prepare("UPDATE articles SET featured_image_locked = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(context.params.id).run();
  if (!result.meta.changes && !await setImageLock(context.env.DB, Number(context.params.id) || 0, false)) return json({ ok: false, error: "Article introuvable" }, 404);
  return json({ ok: true, articleId: context.params.id, locked: false });
}

async function resetArticleImageHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureArticlesSchema(context.env);
  await ensureMediaLibrarySchema(context.env);
  await ensureDraftImageSearchColumns(context.env);

  const articleId = context.params.id;
  const article = await context.env.DB.prepare("SELECT id FROM articles WHERE id = ?").bind(articleId).first<{ id: string }>();
  const draft = article
    ? undefined
    : await context.env.DB.prepare("SELECT id FROM article_drafts WHERE id = ?").bind(Number(articleId)).first<{ id: number }>();

  if (!article && !draft) {
    return json({ ok: false, error: "ARTICLE_NOT_FOUND" }, 404);
  }

  const table = article ? "articles" : "article_drafts";
  const id = article ? articleId : Number(articleId);
  await context.env.DB.batch([
    context.env.DB.prepare("DELETE FROM image_search_attempts WHERE article_id = ?").bind(articleId),
    context.env.DB.prepare(`UPDATE ${table} SET image_search_completed = 0, image_search_status = 'pending', image_search_locked = 0, image_search_started_at = NULL, image_search_completed_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(id),
  ]);
  return json({ ok: true, articleId, sourceTable: table, warning: "Cette action autorise une nouvelle recherche Google Images." });
}

async function mediaListHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureMediaLibrarySchema(context.env);
  const limit = limitFromUrl(context.url, 50);
  const rows = await context.env.DB.prepare("SELECT * FROM media_assets ORDER BY created_at DESC LIMIT ?").bind(limit).all();
  return json({ ok: true, media: rows.results ?? [] });
}

async function mediaDetailHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureMediaLibrarySchema(context.env);
  const media = await context.env.DB.prepare("SELECT * FROM media_assets WHERE id = ?").bind(context.params.id).first();
  if (!media) return json({ ok: false, error: "MEDIA_NOT_FOUND" }, 404);
  const usages = await context.env.DB.prepare("SELECT article_id, role, assigned_by, created_at FROM article_media WHERE media_id = ? ORDER BY created_at DESC").bind(context.params.id).all();
  return json({ ok: true, media, usages: usages.results ?? [] });
}

async function serveMediaHandler(context: RouteContext): Promise<Response> {
  if (!context.env.MEDIA_BUCKET) return new Response("Media storage is not configured", { status: 503 });
  const key = context.url.pathname.replace(/^\/media\//, "");
  // Originaux générés (sans mention visible) : conservés pour la traçabilité, jamais servis.
  if (!key || key.includes("..") || key.startsWith("/") || /^originals(?:\/|%2f)/i.test(key)) return new Response("Not found", { status: 404 });
  // Lecture partielle (Range) : indispensable pour lire les vidéos des rédacteurs (Safari, avance rapide).
  const range = context.request.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (range) {
    const head = await context.env.MEDIA_BUCKET.head(key);
    if (!head) return new Response("Not found", { status: 404 });
    const size = head.size;
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2] || 0));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    const part = await context.env.MEDIA_BUCKET.get(key, { range: { offset: start, length: end - start + 1 } });
    if (!part) return new Response("Not found", { status: 404 });
    const headers = new Headers();
    part.writeHttpMetadata(headers);
    headers.set("accept-ranges", "bytes");
    headers.set("content-range", `bytes ${start}-${end}/${size}`);
    headers.set("content-length", String(end - start + 1));
    headers.set("cache-control", "public, max-age=31536000, immutable");
    return new Response(part.body, { status: 206, headers });
  }
  const object = await context.env.MEDIA_BUCKET.get(key);
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("accept-ranges", "bytes");
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set("x-content-type-options", "nosniff");
  return new Response(object.body, { headers });
}

async function archiveMediaHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureMediaLibrarySchema(context.env);
  await context.env.DB.prepare("UPDATE media_assets SET status = 'archived', updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(context.params.id).run();
  return json({ ok: true, mediaId: context.params.id, status: "archived" });
}

async function imageUsageHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureMediaLibrarySchema(context.env);
  const usage = await context.env.DB.prepare("SELECT * FROM image_api_usage ORDER BY usage_date DESC LIMIT 90").all();
  const totals = await context.env.DB.prepare("SELECT COUNT(*) AS media_count, COALESCE(SUM(size_bytes),0) AS storage_bytes, COALESCE(SUM(usage_count),0) AS assignments FROM media_assets WHERE status = 'active'").first();
  return json({ ok: true, usage: usage.results ?? [], totals });
}

async function imageAuditHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureEditorialMediaSchema(context.env);
  const count = async (sql: string) => Number((await context.env.DB.prepare(sql).first<any>())?.count ?? 0);
  let missingR2Object = 0;
  if (context.env.MEDIA_BUCKET) {
    const assets = (await context.env.DB.prepare("SELECT storage_key_article FROM media_assets WHERE status = 'active' LIMIT 10").all<any>()).results ?? [];
    for (const asset of assets) if (asset.storage_key_article && !(await context.env.MEDIA_BUCKET.head(String(asset.storage_key_article)))) missingR2Object++;
  }
  return json({ ok: true,
    totalArticles: await count("SELECT COUNT(*) AS count FROM articles"),
    missingImage: await count("SELECT COUNT(*) AS count FROM articles WHERE image_url IS NULL OR TRIM(image_url) = ''"),
    invalidReadyState: await count("SELECT COUNT(*) AS count FROM articles WHERE image_status = 'ready' AND (image_url IS NULL OR TRIM(image_url) = '')"),
    duplicateImages: await count("SELECT COUNT(*) AS count FROM (SELECT image_url FROM articles WHERE image_url IS NOT NULL AND TRIM(image_url) != '' GROUP BY image_url HAVING COUNT(*) > 1)"),
    duplicateHashes: await count("SELECT COUNT(*) AS count FROM (SELECT sha256_hash FROM media_assets WHERE sha256_hash IS NOT NULL GROUP BY sha256_hash HAVING COUNT(*) > 1)"),
    remoteGoogleUrls: await count("SELECT COUNT(*) AS count FROM articles WHERE LOWER(COALESCE(image_url,'')) LIKE '%google%' OR LOWER(COALESCE(image_url,'')) LIKE '%gstatic%'"),
    missingR2ObjectSample: missingR2Object,
    r2ObjectsChecked: 10,
    stuckProcessing: await count("SELECT COUNT(*) AS count FROM articles WHERE image_status IN ('searching','downloading','processing') AND updated_at < datetime('now','-30 minutes')"),
    googleNoResult: await count("SELECT COUNT(*) AS count FROM articles WHERE image_status = 'google-no-result'"),
    failed: await count("SELECT COUNT(*) AS count FROM articles WHERE image_status = 'failed'") });
}

async function imageProviderTestHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const query = context.url.searchParams.get("q")?.trim() || "technology data center servers";
  const endpoint = new URL("https://api.openverse.org/v1/images/");
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("page_size", "10");
  const response = await fetch(endpoint, { headers: { accept: "application/json", "user-agent": "BoboNewsImagePipeline/1.0" }, signal: AbortSignal.timeout(20_000) });
  const payload = await response.json().catch(() => ({})) as { results?: Array<{ title?: string; url?: string; width?: number; height?: number }> };
  return json({ ok: response.ok, provider: "openverse", httpStatus: response.status, query, candidates: (payload.results ?? []).map((item) => ({ title: item.title ?? null, url: item.url ?? null, width: item.width ?? 0, height: item.height ?? 0 })).filter((item) => item.url) });
}

async function imageDownloadTestHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const sourceUrl = context.url.searchParams.get("url")?.trim();
  if (!sourceUrl) return json({ ok: false, error: "Missing url" }, 400);
  try {
    const { convertToWebp, downloadImage } = await import("./media/remote-image");
    const downloaded = await downloadImage(sourceUrl);
    if (!context.env.IMAGES) throw new Error("IMAGES_BINDING_NOT_CONFIGURED");
    const converted = await convertToWebp(context.env.IMAGES, downloaded);
    return json({ ok: true, downloaded: { mimeType: downloaded.mimeType, bytes: downloaded.sizeBytes }, converted: { mimeType: converted.mimeType, bytes: converted.sizeBytes, hash: converted.sha256 } });
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 502);
  }
}

async function imagesBackfill(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const body = await readJson<{
    dryRun?: boolean;
    limit?: number;
    status?: string;
    replaceGenericStock?: boolean;
    forceAll?: boolean;
    retryUnresolved?: boolean;
    async?: boolean;
    provider?: "apify" | "openverse";
  }>(context.request);

  const dryRun = body.dryRun !== false;
  const limit = typeof body.limit === "number" ? Math.max(1, Math.min(body.limit, 100)) : 10;
  const statusFilter = body.status?.trim().toLowerCase();
  const categoryFilter = (body as any).category?.trim();
  const articleIdFilter = (body as any).articleId?.trim();
  const replaceGenericStock = body.replaceGenericStock === true;
  const forceApify = body.provider === "apify";
  const forceOpenverse = body.provider === "openverse";
  const forceAll = body.forceAll === true || forceApify;
  const retryUnresolved = body.retryUnresolved === true;
  const requireApify = forceApify;

  // Retraitement du catalogue complet désactivé : les anciens articles gardent leur image.
  // Seule une reprise ciblée d'un article (articleId) reste possible.
  if ((forceAll || retryUnresolved) && !dryRun && !articleIdFilter) {
    return json({ ok: false, error: "RETROFIT_DISABLED", message: "Le retraitement des anciens articles est désactivé." }, 410);
  }

  await ensureEditorialMediaSchema(context.env);
  await ensureArticlesSchema(context.env);

  if (retryUnresolved) {
    // Les jobs interrompus peuvent laisser un verrou encore valide alors
    // qu'aucun traitement ne l'exécute plus. Un rattrapage synchrone explicite
    // reprend la main sur ces verrous orphelins ; les médias déjà prêts restent
    // protégés par les conditions ci-dessous.
    await context.env.DB.prepare("DELETE FROM image_processing_locks").run();
    await context.env.DB.batch([
      context.env.DB.prepare("UPDATE articles SET image_search_completed = 0, image_search_status = 'pending', image_search_locked = 0 WHERE status != 'archived' AND (image_search_status IN ('failed', 'in_progress') OR image_url IS NULL OR image_url = '' OR (image_search_status IN ('searching', 'downloading') AND image_search_started_at < datetime('now', '-10 minutes')))"),
      context.env.DB.prepare("UPDATE article_drafts SET image_search_completed = 0, image_search_status = 'pending', image_search_locked = 0 WHERE status != 'archived' AND (image_search_status IN ('failed', 'in_progress') OR image_url IS NULL OR image_url = '' OR (image_search_status IN ('searching', 'downloading') AND image_search_started_at < datetime('now', '-10 minutes')))"),
    ]);
  }

  if ((forceAll || retryUnresolved) && !dryRun && body.async !== false) {
    const unresolvedWhere = retryUnresolved
      ? " AND ((COALESCE(image_search_completed, 0) = 0 AND image_search_status NOT IN ('searching', 'downloading')) OR image_search_status = 'failed' OR image_url IS NULL OR image_url = '')"
      : "";
    const articles = (await context.env.DB.prepare(`SELECT id FROM articles WHERE status != 'archived'${unresolvedWhere}`).all<{ id: string }>()).results ?? [];
    const drafts = (await context.env.DB.prepare(`SELECT id FROM article_drafts WHERE status != 'archived'${unresolvedWhere}`).all<{ id: number }>()).results ?? [];
    const jobs = [
      ...articles.map((row) => ({ type: "image_backfill", article_id: row.id, source_table: "articles" as const, require_apify: requireApify, created_at: new Date().toISOString() })),
      ...drafts.map((row) => ({ type: "image_backfill", article_id: row.id, source_table: "article_drafts" as const, require_apify: requireApify, created_at: new Date().toISOString() })),
    ];
    for (let index = 0; index < jobs.length; index += 100) {
      await enqueueBatch(context.env, jobs.slice(index, index + 100) as Array<Record<string, unknown>>);
    }
    return json({ ok: true, queued: jobs.length, dryRun: false, provider: forceOpenverse ? "openverse" : "apify", strategy: "one_article_one_photo" });
  }

  // --- Fetch articles whose image has not yet been resolved by search ---
  // (or, when replaceGenericStock is set, whose image is one of the local
  // generic /media/photos/* stock photos reused across many articles)
  const articleParams: Array<string | number> = [];
  let articleQuery = forceAll
    ? "SELECT * FROM articles WHERE status != 'archived'"
    : statusFilter
    ? statusFilter === "missing"
      ? "SELECT * FROM articles WHERE (image_url IS NULL OR TRIM(image_url) = '')"
      : "SELECT * FROM articles WHERE image_status = ?"
    : replaceGenericStock
    ? "SELECT * FROM articles WHERE COALESCE(image_search_completed, 0) = 0 AND (image_url IS NULL OR image_url = '' OR image_kind IN ('missing', 'fallback', 'source', 'opengraph', 'stock', 'generated') OR image_url LIKE '/media/photos/%')"
    : "SELECT * FROM articles WHERE COALESCE(image_search_completed, 0) = 0 AND (image_url IS NULL OR image_url = '' OR image_kind IN ('missing', 'fallback', 'source', 'opengraph', 'stock', 'generated'))";
  if (statusFilter && !forceAll) {
    if (statusFilter !== "missing") articleParams.push(statusFilter);
    articleQuery += " AND status != 'archived'";
  }
  if (categoryFilter) { articleQuery += " AND category = ?"; articleParams.push(categoryFilter); }
  if (articleIdFilter) { articleQuery += " AND id = ?"; articleParams.push(articleIdFilter); }
  articleQuery += retryUnresolved
    ? " ORDER BY COALESCE(updated_at, created_at) ASC LIMIT ?"
    : " ORDER BY COALESCE(published_at, created_at) DESC LIMIT ?";
  articleParams.push(limit);
  const articleStatement = context.env.DB.prepare(articleQuery);
  const articleRows = (await (articleParams.length
    ? articleStatement.bind(...articleParams)
    : articleStatement
  ).all<ArticleRow>()).results ?? [];

  // --- Fetch drafts whose image has not yet been resolved by search ---
  const draftParams: Array<string | number> = [];
  let draftQuery = forceAll
    ? "SELECT d.*, c.id AS cluster_id_ref FROM article_drafts d LEFT JOIN clusters c ON c.id = d.cluster_id WHERE d.status != 'archived'"
    : statusFilter
    ? statusFilter === "missing"
      ? "SELECT d.*, c.id AS cluster_id_ref FROM article_drafts d LEFT JOIN clusters c ON c.id = d.cluster_id WHERE (d.image_url IS NULL OR TRIM(d.image_url) = '')"
      : "SELECT d.*, c.id AS cluster_id_ref FROM article_drafts d LEFT JOIN clusters c ON c.id = d.cluster_id WHERE d.image_status = ?"
    : `
    SELECT d.*, c.id AS cluster_id_ref
    FROM article_drafts d
    LEFT JOIN clusters c ON c.id = d.cluster_id
    WHERE COALESCE(d.image_search_completed, 0) = 0 AND (d.image_url IS NULL OR d.image_url = '' OR d.image_kind IN ('missing', 'fallback', 'source', 'opengraph', 'stock', 'generated')${replaceGenericStock ? " OR d.image_url LIKE '/media/photos/%'" : ""})
  `;
  if (statusFilter && statusFilter !== "missing" && !forceAll) draftParams.push(statusFilter);
  draftQuery += retryUnresolved
    ? " ORDER BY COALESCE(d.updated_at, d.created_at) ASC LIMIT ?"
    : " ORDER BY COALESCE(d.published_at, d.created_at) DESC LIMIT ?";
  draftParams.push(limit);
  const draftStatement = context.env.DB.prepare(draftQuery);
  const draftRows = (await (draftParams.length
    ? draftStatement.bind(...draftParams)
    : draftStatement
  ).all()).results ?? [];

  let processedCount = 0;
  let backfilledCount = 0;
  let readyCount = 0;
  let failedCount = 0;
  let googleBlockedCount = 0;
  let googleNoResultCount = 0;
  const details: Array<Record<string, unknown>> = [];

  // Helper: try raw_items chain for a draft
  async function findRawItemImage(env: Env, draft: Record<string, unknown>): Promise<{ imageUrl?: string; imageAlt?: string; imageSource?: string; provider?: string } | null> {
    // Les images des flux et leurs OG ne doivent plus devenir les visuels
    // publics des articles. Le résolveur thématique est appelé ensuite.
    return null;

    /* legacy source-image lookup kept out of the publication path */
    /*
    const clusterId = (draft as any).cluster_id ?? (draft as any).cluster_id_ref;
    if (!clusterId) return null;

    const rawItems = await env.DB.prepare(`
      SELECT ri.image_url, ri.image_alt, ri.url, ri.title, s.name as source_name
      FROM cluster_items ci
      JOIN raw_items ri ON ri.id = ci.raw_item_id
      LEFT JOIN sources s ON s.id = ri.source_id
      WHERE ci.cluster_id = ?
      ORDER BY ri.published_at DESC
    `).bind(Number(clusterId)).all();

    const items = rawItems.results ?? [] as Array<Record<string, unknown>>;
    const { isLogoUrl, validateCandidateImage } = await import("./media/image-search");
    const { isMediaWithLogo } = await import("./media/image-resolver");

    // Priority 1: raw_items.image_url (on ignore les logos/favicons et les medias
    // dont les vignettes portent systematiquement un bandeau/logo de la chaine)
    for (const item of items) {
      const url = (item as any).image_url as string | undefined;
      const sourceName = (item as any).source_name as string | undefined;
      if (isMediaWithLogo(sourceName)) continue;
      if (url && isValidImageUrl(url) && !isLogoUrl(url) && validateCandidateImage({ url })) {
        return {
          imageUrl: url,
          imageAlt: (item as any).image_alt as string || (item as any).title as string || undefined,
          imageSource: sourceName || "RSS",
          provider: "raw_items",
        };
      }
    }

    // Priority 2: OpenGraph from raw_items.url (meme regle : on ignore les medias a logo)
    for (const item of items) {
      const sourceUrl = (item as any).url as string | undefined;
      const sourceName = (item as any).source_name as string | undefined;
      if (isMediaWithLogo(sourceName)) continue;
      if (sourceUrl) {
        try {
          const response = await fetch(sourceUrl, { signal: AbortSignal.timeout(5000) });
          const html = await response.text();
          const ogMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
          if (ogMatch?.[1]) {
            const ogUrl = ogMatch[1].replace(/^http:/i, "https:");
            if (isValidImageUrl(ogUrl) && validateCandidateImage({ url: ogUrl })) {
              return {
                imageUrl: ogUrl,
                imageAlt: html.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i)?.[1] || (item as any).title as string || undefined,
                imageSource: "opengraph",
                provider: "opengraph",
              };
            }
          }
        } catch {
          continue;
        }
      }
    }

    return null;
    */
  }

  // --- Process articles ---
  for (const row of articleRows) {
    if (limit > 0 && processedCount >= limit) break;
    processedCount++;

    const item: Record<string, unknown> = {
      id: row.id,
      slug: row.slug,
      title: row.title,
      category: row.category,
      source: "articles",
    };

    try {
      if (dryRun) {
        const { generateImageSearchQuery } = await import("./media/image-query-generator");
        const plan = generateImageSearchQuery({ title: row.title, category: row.category });
        item.primaryQuery = plan.primaryQuery; item.alternativeQueries = plan.alternativeQueries; item.skipped = true; item.reason = "DRY_RUN_NO_EXTERNAL_SIDE_EFFECT"; details.push(item); continue;
      }
      const { resolveAndPersistArticleImage } = await import("./media/article-image-pipeline");
      const result = await resolveAndPersistArticleImage(context.env, { ...row, featured_image_media_id: (row as any).featured_image_media_id, featured_image_locked: (row as any).featured_image_locked }, "articles", { forceSearch: forceAll || retryUnresolved || replaceGenericStock, requireApify, provider: forceOpenverse ? "openverse" : undefined });
      item.status = result.status;
      item.errorCode = (result as any).errorCode ?? null;
      item.mediaId = (result as any).mediaId ?? null;
      if (["external", "internal", "cache", "already-stored"].includes(String(result.status))) { backfilledCount++; readyCount++; }
      else { failedCount++; item.failed = true; if (result.status === "google-blocked") googleBlockedCount++; if (result.status === "google-no-result") googleNoResultCount++; }
    } catch (error) {
      item.skipped = true;
      item.failed = true;
      failedCount++;
      item.reason = error instanceof Error ? error.message : "Erreur inconnue";
    }

    details.push(item);
  }

  // --- Process drafts ---
  for (const draft of draftRows) {
    if (limit > 0 && processedCount >= limit) break;
    processedCount++;

    const draftRecord = draft as Record<string, unknown>;
    const draftId = draftRecord.id;
    const item: Record<string, unknown> = {
      id: draftId,
      slug: draftRecord.slug,
      title: draftRecord.title,
      category: draftRecord.category,
      source: "article_drafts",
    };

    try {
      // Priority 1: raw_items.image_url
      const rawImage = await findRawItemImage(context.env, draftRecord);
      if (rawImage) {
        item.imageUrl = rawImage.imageUrl;
        item.imageAlt = rawImage.imageAlt;
        item.imageSource = rawImage.imageSource;
        item.imageKind = "source";
        item.provider = rawImage.provider;
        item.confidence = 85;

        if (!dryRun) {
          const now = new Date().toISOString();
          await context.env.DB.prepare(`
            UPDATE article_drafts SET
              image_url = ?, image_alt = ?, image_source = ?, image_kind = 'source'
            WHERE id = ?
          `).bind(rawImage.imageUrl, rawImage.imageAlt ?? null, rawImage.imageSource ?? null, draftId).run();
        }
        backfilledCount++;
        details.push(item);
        continue;
      }

      // Priority 2: Google Images Playwright search (same atomic pipeline as published articles),
      // stored automatically in R2 + media_assets.
      if (dryRun) { item.skipped = true; item.reason = "DRY_RUN_NO_EXTERNAL_SIDE_EFFECT"; details.push(item); continue; }
      const { resolveAndPersistArticleImage } = await import("./media/article-image-pipeline");
      const imageResult = await resolveAndPersistArticleImage(context.env, {
        id: String(draftId),
        title: (draftRecord.title as string) ?? "",
        category: (draftRecord.category as string) ?? "",
        image_url: (draftRecord.image_url as string) ?? null,
        featured_image_media_id: (draftRecord as any).featured_image_media_id ?? null,
        featured_image_locked: (draftRecord as any).featured_image_locked ?? null,
        image_alt: (draftRecord.image_alt as string) ?? null,
        image_search_completed: (draftRecord as any).image_search_completed ?? null,
      }, "article_drafts", { forceSearch: forceAll || retryUnresolved || replaceGenericStock, requireApify, provider: forceOpenverse ? "openverse" : undefined });

      if (["external", "internal", "cache", "already-stored"].includes(String(imageResult.status))) {
        item.status = imageResult.status;
        item.mediaId = (imageResult as any).mediaId ?? null;
        item.provider = (imageResult as any).provider ?? "bright-data";
        item.imageUrl = (imageResult as any).imageUrl ?? null;
        backfilledCount++;
        readyCount++;
        details.push(item);
        continue;
      }

      item.failed = true;
      item.reason = String(imageResult.status ?? "IMAGE_NOT_READY");
      item.errorCode = (imageResult as any).errorCode ?? null;
      failedCount++;
      if (imageResult.status === "google-blocked") googleBlockedCount++;
      if (imageResult.status === "google-no-result") googleNoResultCount++;
    } catch (error) {
      item.skipped = true;
      item.failed = true;
      failedCount++;
      item.reason = error instanceof Error ? error.message : "Erreur inconnue";
    }

    details.push(item);
  }

  return json({
    ok: true,
    dryRun,
    processedCount,
    backfilledCount,
    readyCount,
    failedCount,
    googleBlockedCount,
    googleNoResultCount,
    skippedCount: details.filter((d) => d.skipped).length,
    limit: limit > 0 ? limit : null,
    statusFilter: statusFilter ?? null,
    details,
  });
}

async function callOpenRouter(env: Env, systemPrompt: string, userPrompt: string, maxTokens = 16000, stage = "openrouter_call", ref?: string | number): Promise<string> {
  const result = await openRouterChat(env, {
    systemPrompt,
    userPrompt,
    maxTokens,
    temperature: 0.7,
    timeoutMs: 60_000,
    stage,
    ref,
  });
  return result.text.trim();
}

async function reconcileLocalArticleImages(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const body = await readJson<{ dryRun?: boolean; limit?: number }>(context.request);
  const dryRun = body.dryRun === true;
  const limit = Math.max(1, Math.min(Number(body.limit ?? 100), 500));
  const includeExternal = (body as { includeExternal?: boolean }).includeExternal === true;
  const publicSiteUrl = context.env.PUBLIC_SITE_URL;
  if (!publicSiteUrl) return json({ ok: false, error: "PUBLIC_SITE_URL_NOT_CONFIGURED" }, 503);
  const { validateStoredImage } = await import("./media/stored-image-validation");
  const rows = (await context.env.DB.prepare(`
    SELECT id, title, image_url, featured_image_url, image_kind
    FROM articles
    WHERE status = 'published'
      AND COALESCE(image_url, '') LIKE '/media/%'
      AND (featured_image_url IS NULL OR featured_image_url = '' OR image_search_status != 'stored')
    ORDER BY COALESCE(published_at, created_at) DESC
    LIMIT ?
  `).bind(limit).all<any>()).results ?? [];
  const details: Array<Record<string, unknown>> = [];
  const updates: D1PreparedStatement[] = [];
  for (const row of rows) {
    try {
      const validation = await validateStoredImage(String(row.image_url), publicSiteUrl);
      const detail = { id: row.id, imageUrl: row.image_url, valid: validation.valid, reason: validation.reason ?? null, bytes: validation.bytes ?? null };
      details.push(detail);
      if (validation.valid && !dryRun) {
        updates.push(context.env.DB.prepare(`UPDATE articles SET featured_image_url = ?, image_url = ?, image_kind = 'specific', image_status = 'ready', image_search_status = 'stored', image_search_completed = 1, image_search_locked = 1, image_search_completed_at = COALESCE(image_search_completed_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(row.image_url, row.image_url, row.id));
      }
    } catch (error) {
      details.push({ id: row.id, imageUrl: row.image_url, valid: false, reason: error instanceof Error ? error.message : "VALIDATION_FAILED" });
    }
  }
  const draftRows = (await context.env.DB.prepare(`
    SELECT id, title, category, image_url
    FROM article_drafts
    WHERE status = 'published'
      AND ${includeExternal ? "COALESCE(image_url, '') LIKE 'http%'" : "COALESCE(image_url, '') LIKE '/media/photos/%'"}
      AND COALESCE(image_kind, '') NOT IN ('specific', 'generated', 'editorial', 'wikimedia')
      AND COALESCE(image_source, '') != 'manual_image_repair_required'
    ORDER BY COALESCE(published_at, created_at) DESC
    LIMIT ?
  `).bind(limit).all<any>()).results ?? [];
  for (const row of draftRows) {
    const imageUrl = String(row.image_url ?? "");
    // Ancien visuel de rubrique : jamais remplacé par une autre image de rubrique.
    if (imageUrl.includes("/editorial/")) continue;
    try {
      if (includeExternal) {
        const { downloadImage, convertToWebp } = await import("./media/remote-image");
        const { createMediaStorage } = await import("./media/media-storage");
        const storage = createMediaStorage(context.env.MEDIA_BUCKET, context.env.MEDIA_PUBLIC_URL);
        if (!storage || !context.env.IMAGES) throw new Error("STORAGE_NOT_CONFIGURED");
        const sourceUrl = String(row.image_url);
        const processed = await convertToWebp(context.env.IMAGES, await downloadImage(sourceUrl));
        const mediaId = `media_legacy_${crypto.randomUUID().replace(/-/g, "")}`;
        const key = `articles/legacy/${String(row.id).replace(/[^a-zA-Z0-9_-]/g, "_")}-${processed.sha256}.webp`;
        const existing = await context.env.DB.prepare("SELECT id, public_url_article FROM media_assets WHERE sha256_hash = ? LIMIT 1").bind(processed.sha256).first<{ id: string; public_url_article: string }>();
        let publicUrl = existing?.public_url_article;
        if (!publicUrl) {
          await storage.upload(key, processed, { sourceUrl, provider: "legacy", rightsStatus: "pending_review" });
          if (!(await storage.exists(key))) throw new Error("STORAGE_UPLOAD_NOT_CONFIRMED");
          publicUrl = storage.getPublicUrl(key);
          await context.env.DB.prepare(`INSERT INTO media_assets (id, original_source_url, original_source_domain, original_provider, storage_provider, storage_key_article, public_url_article, mime_type, extension, width, height, aspect_ratio, size_bytes, sha256_hash, title, alt_text, search_query, normalized_search_query, category, rights_status, validation_status) VALUES (?, ?, ?, 'legacy', 'r2', ?, ?, 'image/webp', 'webp', 1200, 675, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', 'validated')`).bind(mediaId, sourceUrl, new URL(sourceUrl).hostname, key, publicUrl, 1200 / 675, processed.sizeBytes, processed.sha256, String(row.title ?? row.category ?? ""), String(row.title ?? row.category ?? ""), sourceUrl, sourceUrl, String(row.category ?? "")).run();
        }
        details.push({ id: row.id, source: "article_drafts", imageUrl: publicUrl, valid: true, migrated: true, bytes: processed.sizeBytes });
        if (!dryRun) updates.push(context.env.DB.prepare("UPDATE article_drafts SET image_url = ?, image_kind = 'specific', image_source = 'legacy' WHERE id = ?").bind(publicUrl, row.id));
        continue;
      }
      const validation = await validateStoredImage(imageUrl, publicSiteUrl);
      details.push({ id: row.id, source: "article_drafts", imageUrl, valid: validation.valid, reason: validation.reason ?? null, bytes: validation.bytes ?? null });
      if (validation.valid && !dryRun) {
        updates.push(context.env.DB.prepare("UPDATE article_drafts SET image_url = ?, image_kind = 'specific', image_source = 'local' WHERE id = ?").bind(imageUrl, row.id));
      }
    } catch (error) {
      details.push({ id: row.id, source: "article_drafts", imageUrl, valid: false, reason: error instanceof Error ? error.message : "VALIDATION_FAILED" });
      if (includeExternal && !dryRun) updates.push(context.env.DB.prepare("UPDATE article_drafts SET image_kind = 'fallback', image_source = 'manual_image_repair_required' WHERE id = ?").bind(row.id));
    }
  }
  if (updates.length) await context.env.DB.batch(updates);
  return json({ ok: true, dryRun, analysed: details.length, validated: details.filter((item) => item.valid).length, updated: dryRun ? 0 : updates.length, details });
}

async function repairStructuredContentLlm(env: Env, article: {
  title: string;
  category: string;
  excerpt: string;
  content: string;
}, options?: { deadlineAt?: number; ref?: string | number }): Promise<ReturnType<typeof normalizeStructuredArticleResponse>> {
  if (options?.deadlineAt !== undefined && Date.now() > options.deadlineAt) return null;

  const systemPrompt = `${STRUCTURED_CONTENT_SYSTEM_PROMPT}

Important : tu utilises les informations fournies, sans inventer de faits. Retourne un JSON complet même si le contenu historique est mal formé.`;
  const userPrompt = `Titre : ${article.title}
Catégorie : ${article.category}
Résumé actuel : ${article.excerpt}
Contenu historique à nettoyer et restructurer :
${article.content}

Retourne uniquement l'objet JSON structuré demandé. Ne recopie pas le titre dans les autres champs.`;

  const raw = await callOpenRouter(env, systemPrompt, userPrompt, 12000, "structured_content_repair", options?.ref);
  return normalizeStructuredArticleResponse(raw, article);
}



async function fetchOpenGraphImage(url: string): Promise<{ imageUrl: string; imageAlt?: string } | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const html = await response.text();
    const ogMatch = html.match(/<meta\s+(?:property|name)="og:image"\s+content="([^"]+)"/i)
      || html.match(/<meta\s+content="([^"]+)"\s+(?:property|name)="og:image"/i)
      || html.match(/<meta\s+(?:property|name)="twitter:image"\s+content="([^"]+)"/i)
      || html.match(/<meta\s+content="([^"]+)"\s+(?:property|name)="twitter:image"/i);
    
    if (ogMatch?.[1]) {
      const imageUrl = ogMatch[1].replace(/^http:/i, "https:");
      const altMatch = html.match(/<meta\s+(?:property|name)="og:image:alt"\s+content="([^"]+)"/i)
        || html.match(/<meta\s+content="([^"]+)"\s+(?:property|name)="og:image:alt"/i);
      return {
        imageUrl,
        imageAlt: altMatch?.[1] || undefined,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

async function needsLicensedPhoto(env: Env, draft: ClusterDraftRow) {
  if (!draft.id || !draft.image_url?.trim() || !draft.image_credit?.trim()) return true;
  if (["fallback","placeholder"].includes(draft.image_kind ?? "")) return true;
  return !await hasPublicationPhoto(env.DB,"article_drafts",draft.id);
}

async function repairImageForArticle(env: Env, candidate: {
  id: string | number;
  title: string;
  category: string;
  tags: string[];
  sourceUrl?: string;
  clusterId?: number;
}): Promise<{ imageUrl: string; imageAlt: string; imageCredit?: string; imageSource?: string; imageKind: string } | null> {
  // Réutilise le pipeline atomique pour les brouillons comme pour les articles.
  // Il revendique l'article, interroge le fournisseur disponible, stocke l'image
  // dans R2 puis rattache le média à la ligne D1.
  const { resolveAndPersistArticleImage } = await import("./media/article-image-pipeline");
  const source = candidate.clusterId ? (await getClusterSourceItems(env,candidate.clusterId)).find(item=>recentSource(item.published_at)) : undefined;
  const result = await resolveAndPersistArticleImage(env, {
    excerpt: source?.excerpt ?? null,
    id: String(candidate.id),
    title: candidate.title,
    category: candidate.category,
    tags: candidate.tags,
    source_url: candidate.sourceUrl ?? source?.url ?? null,
    image_url: null,
    image_alt: null,
  }, "article_drafts", { forceSearch: true });

  if (!result.imageUrl) return null;

  const stored = await env.DB.prepare(
    "SELECT image_url, image_alt, image_credit, image_source, image_kind FROM article_drafts WHERE id = ?",
  ).bind(Number(candidate.id)).first<{
    image_url?: string | null;
    image_alt?: string | null;
    image_credit?: string | null;
    image_source?: string | null;
    image_kind?: string | null;
  }>();

  if (!stored?.image_url) return null;
  return {
    imageUrl: stored.image_url,
    imageAlt: stored.image_alt ?? candidate.title,
    imageCredit: stored.image_credit ?? undefined,
    imageSource: stored.image_source ?? undefined,
    imageKind: stored.image_kind ?? "openverse",
  };
}

/** Budget D1 du jour, version du catalogue et avancement des copies de secours. */
async function resilienceStatusHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const budget = await d1BudgetState(context.env.DB,{limit:positiveLimit(context.env.D1_EDITORIAL_ROWS,50_000_000)});
  const { state } = await resilienceState(context.env);
  const version = await context.env.DB.prepare("SELECT MAX(id) AS v FROM catalog_changes").first<{ v: number }>().catch(() => null);
  return json({ ok: true, budget, catalogVersion: version?.v ?? 0, state });
}

/** Synchronisation des copies de secours à la demande (initialisation, test de charge). */
async function resilienceSyncHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const body = await context.request.json().catch(() => ({})) as { migrate?: boolean; lists?: boolean };
  const started = Date.now();
  const report = await syncResilience(context.env, { migrate: body.migrate !== false, lists: body.lists !== false });
  await flushD1Budget(context.env.DB, true);
  return json({ ok: true, durationMs: Date.now() - started, report });
}

let missionControlCache: { at: number; body: unknown } | null = null;

/**
 * Mission Control : consommation D1 (compteur du Worker et mesure Cloudflare relevée par
 * le workflow toutes les 2 h), cache, R2, Workers, copies de secours, disponibilité,
 * derniers articles, erreurs, déploiements. Réponse gardée 60 s : le tableau de bord ne
 * devient pas lui-même une source de lectures (une cinquantaine de lignes au plus).
 */
async function missionControlHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const { env } = context;
  if (missionControlCache && Date.now() - missionControlCache.at < 60_000 && context.url.searchParams.get("refresh") !== "1") return json({ ...(missionControlCache.body as object), cached: true });
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const yesterday = new Date(now.getTime() - 86_400_000).toISOString().slice(0, 10);
  const safe = async <T>(promise: Promise<T>, fallback: T) => { try { return await promise; } catch { return fallback; } };
  await flushD1Budget(env.DB, true);
  const budget = await d1BudgetState(env.DB, { features: true, limit: positiveLimit(env.D1_EDITORIAL_ROWS,50_000_000) });
  await safe(env.DB.prepare("CREATE TABLE IF NOT EXISTS ops_metrics (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)").run(), null);
  const [features, ops, resilience, runs, pending] = await Promise.all([
    safe(env.DB.prepare("SELECT day, feature, rows_read, calls FROM d1_budget_features WHERE day IN (?, ?)").bind(day, yesterday).all<FeatureRow>().then((r) => r.results ?? []), [] as FeatureRow[]),
    safe(env.DB.prepare("SELECT key, value, updated_at FROM ops_metrics").all<{ key: string; value: string; updated_at: string }>().then((r) => r.results ?? []), []),
    safe(env.DB.prepare("SELECT key, value, updated_at FROM resilience_state").all<{ key: string; value: string; updated_at: string }>().then((r) => r.results ?? []), []),
    safe(env.DB.prepare("SELECT id, cron, status, started_at, completed_at, articles_published, substr(error_message, 1, 300) AS error, substr(details,1,1600) AS details FROM automation_runs ORDER BY started_at DESC LIMIT 12").all<Record<string, unknown>>().then((r) => r.results ?? []), []),
    // Brouillons en attente des 3 derniers jours (index status + created_at : lecture bornée).
    safe(env.DB.prepare("SELECT status, COUNT(*) AS n FROM article_drafts WHERE status IN ('draft', 'ready', 'reviewed', 'review_pending', 'repair_needed') AND created_at >= datetime('now', '-3 days') GROUP BY status").all<{ status: string; n: number }>().then((r) => r.results ?? []), []),
  ]);
  const opsData = Object.fromEntries(ops.map((row) => { try { return [row.key, { ...JSON.parse(row.value), updatedAt: row.updated_at }]; } catch { return [row.key, { updatedAt: row.updated_at }]; } }));
  const searchManifest = env.MEDIA_BUCKET ? await safe(readManifest(env.MEDIA_BUCKET), null) : null;
  const latest = await safe(serveList(catalogDeps(env), { key: "list||500|1", limit: 500, summary: true }).then((served) => (JSON.parse(served.body) as Array<Record<string, unknown>>).slice(0, 8).map((item) => ({ title: item.title, slug: item.slug, category: item.category, publishedAt: item.published_at ?? item.publishedAt, imageUrl: item.image_url ?? item.imageUrl, imageKind: item.image_kind ?? item.imageKind, imageCredit: item.image_credit ?? item.imageCredit }))), []);
  const [targets, aiUsage, funnel, queue, lastCollection, lastPublication, agents] = await Promise.all([
    safe(getMissingEditorialTargets(env,getTodayParisDateStr()),null),
    safe(neuronsUsedToday(env.DB), null),
    safe(computeFunnel(env.DB,24),null),
    safe(env.DB.prepare("SELECT COUNT(*) AS n FROM editorial_dlq").first<{n:number}>(),null),
    safe(env.DB.prepare("SELECT completed_at FROM automation_runs WHERE cron=? AND status='completed' ORDER BY started_at DESC LIMIT 1").bind(RSS).first<{completed_at:string}>(),null),
    safe(env.DB.prepare("SELECT MAX(t) AS at FROM (SELECT MAX(published_at) t FROM article_drafts WHERE status='published' UNION ALL SELECT MAX(published_at) FROM articles WHERE status='published')").first<{at:string}>(),null),
    safe(env.DB.prepare("SELECT agent, MAX(created_at) AS last_at, SUM(level='error') AS errors FROM agent_logs WHERE created_at>=datetime('now','-24 hours') GROUP BY agent").all().then(r=>r.results),null)
  ]);
  const [llmRecent, incidents, lastSlot] = await Promise.all([
    // Derniers appels IA (clé primaire décroissante : 40 lignes lues).
    safe(env.DB.prepare("SELECT created_at, model, stage, ok, status, substr(error,1,240) AS error FROM llm_calls ORDER BY id DESC LIMIT 40").all<{ created_at: string; model: string; stage: string; ok: number; status: number | null; error: string | null }>().then((r) => r.results ?? []), []),
    safe(env.DB.prepare("SELECT key, severity, title, substr(detail,1,500) AS detail, first_seen, last_seen FROM supervisor_incidents WHERE status = 'open' ORDER BY severity = 'critical' DESC, last_seen DESC").all<Record<string, unknown>>().then((r) => r.results ?? []), []),
    safe(env.DB.prepare("SELECT started_at, articles_published, substr(details,1,1600) AS details FROM automation_runs WHERE cron = ? AND status = 'completed' ORDER BY started_at DESC LIMIT 1").bind(PUBLISH).first<{ started_at: string; articles_published: number; details: string | null }>(), null),
  ]);
  const provider = (match: (model: string) => boolean) => {
    const calls = llmRecent.filter((call) => match(call.model));
    const lastOk = calls.find((call) => call.ok);
    const lastError = calls.find((call) => !call.ok);
    return { calls: calls.length, ok: calls.filter((call) => call.ok).length, lastSuccessAt: lastOk?.created_at ?? null, lastError: lastError ? { at: lastError.created_at, model: lastError.model, status: lastError.status, message: lastError.error } : null };
  };
  const workersAi = provider((model) => model.startsWith("@cf/"));
  const openRouter = provider((model) => !model.startsWith("@cf/"));
  const slotDetails = (() => { try { return lastSlot?.details ? JSON.parse(lastSlot.details) as { notes?: string[]; source?: string } : null; } catch { return null; } })();
  const providers = {
    workersAi: { ...workersAi, status: aiUsage?.exhausted ? "suspendu (allocation)" : workersAi.calls && !workersAi.ok ? "en échec" : "disponible", used: aiUsage?.used ?? null, limit: workersAiDailyLimit(env), dailyUsdCap: Number(env.AI_DAILY_USD) || null },
    openRouter: { ...openRouter, configured: Boolean(env.OPENROUTER_API_KEY), status: !env.OPENROUTER_API_KEY ? "non configuré" : openRouter.lastError?.status === 401 && !openRouter.ok ? "clé refusée (401) : renouveler OPENROUTER_API_KEY" : openRouter.calls && !openRouter.ok ? "en échec" : "disponible" },
  };
  const [breakers, monthCost] = await Promise.all([safe(providerStatuses(env), []), safe(workersAiMonthCostUsd(env.DB, Number(env.AI_USD_PER_1000)), null)]);
  const dayCost = aiUsage ? Math.max(0, aiUsage.used - FREE_DAILY_NEURONS) * Number(env.AI_USD_PER_1000) / 1000 : null;
  const budgets = {
    dailyUsdCap: Number(env.AI_DAILY_USD) || null, monthlyUsdCap: Number(env.AI_MONTHLY_USD) || null,
    dayUsd: dayCost === null ? null : Number(dayCost.toFixed(3)), monthUsd: monthCost === null ? null : Number(monthCost.toFixed(2)),
    // Coût réel par article publié aujourd'hui : neurones du jour / publications (UTC ≈ jour de Paris).
    neuronsPerArticle: aiUsage && targets?.publishedToday ? Math.round(aiUsage.used / targets.publishedToday) : null,
    usdPerArticle: dayCost !== null && targets?.publishedToday ? Number((dayCost / targets.publishedToday).toFixed(4)) : null,
  };
  const body = {
    ok: true,
    generatedAt: now.toISOString(),
    cached: false,
    editorial: { providers, breakers, queues: configuredLanes(env), budgets, incidents, lastSlot: lastSlot ? { at: lastSlot.started_at, published: lastSlot.articles_published, outcome: slotDetails?.source ?? null, causes: slotDetails?.notes ?? [] } : null, estimatedCost: aiUsage && Number(env.AI_USD_PER_1000)>0 ? {
      day: (Math.max(0,aiUsage.used-FREE_DAILY_NEURONS)*Number(env.AI_USD_PER_1000)/1000).toFixed(3),
      month: (30*Math.max(0,aiUsage.used-FREE_DAILY_NEURONS)*Number(env.AI_USD_PER_1000)/1000).toFixed(2)
    } : null, published:targets?.publishedToday ?? null, target:HOURLY_ARTICLES_PER_DAY, categories:targets?.categories, lastPublication:lastPublication?.at, lastCollection:lastCollection?.completed_at, aiUsage, aiLimit:workersAiDailyLimit(env), funnel, agents, deadLetters:queue?.n ?? null, ceiling:positiveLimit(env.D1_EDITORIAL_ROWS,50000000) },
    d1: {
      worker: { day, rowsRead: budget.rowsRead, level: budget.level, projection: projectDaily(budget.rowsRead, now), thresholds: editorialThresholds(budget.limit) },
      features: featureBreakdown(features, day),
      featuresYesterday: featureBreakdown(features, yesterday),
      yesterdayRowsRead: features.filter((row) => row.day === yesterday && !row.feature.startsWith("cache:")).reduce((sum, row) => sum + Number(row.rows_read), 0),
      cloudflare: opsData.cloudflare?.d1 ?? null,
    },
    cache: { today: cacheStats(features, day), yesterday: cacheStats(features, yesterday) },
    r2: opsData.cloudflare?.r2 ?? null,
    workers: opsData.cloudflare?.workers ?? null,
    resilience: {
      state: Object.fromEntries(resilience.map((row) => [row.key, row.value])),
      lastSync: resilience.reduce((last, row) => (row.updated_at > last ? row.updated_at : last), ""),
      searchIndex: searchManifest,
    },
    availability: opsData.availability ?? null,
    deployments: opsData.deployments ?? null,
    metricsUpdatedAt: opsData.cloudflare?.updatedAt ?? null,
    latestArticles: latest,
    pipeline: {
      runs,
      errors: runs.filter((run) => run.status === "failed" || run.error),
      today: pipelineStats(features, day),
      yesterday: pipelineStats(features, yesterday),
      pending: Object.fromEntries(pending.map((row) => [row.status, Number(row.n)])),
      pendingTotal: pending.reduce((sum, row) => sum + Number(row.n), 0),
    },
    crons: cronStates(Object.fromEntries(resilience.map((row) => [row.key, row.value]))),
    mode: {
      label: outageSimulated(env) ? "dégradé (panne D1 simulée)" : databaseDegraded() ? "dégradé (D1 indisponible : copies de secours)" : budget.level === "ok" ? "normal" : `économie D1 (${budget.level})`,
      budgetLevel: budget.level,
      degraded: databaseDegraded() || outageSimulated(env),
    },
    outageSimulation: outageSimulated(env),
  };
  missionControlCache = { at: Date.now(), body };
  return json(body);
}

/** Tableau de bord de la refonte photographique du catalogue. */
async function retrofitStatusHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  return json(await retrofitStatus(context.env, { refresh: false, flaggedLimit: Number(context.url.searchParams.get("flagged") ?? 100) || 100 }));
}

/** La refonte du catalogue est arrêtée définitivement : plus aucun lot ne peut être lancé. */
async function retrofitRunHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  return json({ ok: false, error: "RETROFIT_DISABLED", message: "Le retraitement des anciens articles est désactivé." }, 410);
}

async function brandingStatusHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  return json(await brandingStatus(context.env.DB));
}

async function brandingRunHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const body = await context.request.json().catch(() => ({})) as { limit?: number; chain?: boolean; article_id?: number };
  if (body.article_id) return json(await brandArticle(context.env, Number(body.article_id)));
  return json(await runBrandingSweep(context.env, { limit: body.limit, chain: body.chain !== false }));
}

async function retrofitRollbackHandler(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const body = await context.request.json().catch(() => ({})) as { articleId?: number; all?: boolean };
  // Aucune restauration massive : seule une restauration ciblée, article par article, reste possible.
  if (body.all) return json({ ok: false, error: "MASS_ROLLBACK_DISABLED" }, 410);
  if (!body.articleId) return json({ ok: false, error: "articleId requis" }, 400);
  return json(await rollbackRetrofit(context.env, Number(body.articleId)));
}

/** Suivi du remplacement des photos génériques par de vraies photos (stratégie v2). */
async function photoStrategyStatus(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const [counts, recent] = await Promise.all([
    context.env.DB.prepare(PHOTO_STRATEGY_COUNTS_SQL).first<Record<string, number>>(),
    context.env.DB.prepare(PHOTO_STRATEGY_RECENT_SQL).all(),
  ]);
  const { googleQuotaDay, GOOGLE_DAILY_QUERY_LIMIT, GOOGLE_RESERVED_FOR_NEW } = await import("./media/article-image-pipeline");
  const budget = await context.env.DB.prepare("SELECT used, used_new, used_backfill, exhausted FROM image_google_budget WHERE day = ?").bind(googleQuotaDay()).first<Record<string, number | string>>().catch(() => null);
  return json({ ok: true, perRun: PHOTO_UPGRADES_PER_RUN, counts: counts ?? {}, recent: recent.results ?? [], google: { day: googleQuotaDay(), limit: GOOGLE_DAILY_QUERY_LIMIT, reservedForNew: GOOGLE_RESERVED_FOR_NEW, used: budget?.used ?? 0, usedNew: budget?.used_new ?? 0, usedBackfill: budget?.used_backfill ?? 0, exhausted: budget?.exhausted ?? "" } });
}

/** Lance tout de suite un lot de remplacement (sans attendre le passage horaire). */
async function photoStrategyRun(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const result = await enqueuePhotoUpgrades(context.env, PHOTO_UPGRADES_PER_RUN);
  return json({ ok: true, ...result });
}

async function imagesBackfillStatus(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureEditorialMediaSchema(context.env);
  await ensureArticlesSchema(context.env);
  const result = await context.env.DB.prepare(`
    SELECT source_table, total, completed, ready, failed, apify
    FROM (
      SELECT 'articles' AS source_table,
        COUNT(*) AS total,
        SUM(CASE WHEN COALESCE(image_search_completed, 0) = 1 THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN image_search_status = 'ready' AND image_url IS NOT NULL AND image_url != '' THEN 1 ELSE 0 END) AS ready,
        SUM(CASE WHEN image_search_status = 'failed' THEN 1 ELSE 0 END) AS failed,
        SUM(CASE WHEN image_search_provider = 'apify' THEN 1 ELSE 0 END) AS apify
      FROM articles WHERE status != 'archived'
      UNION ALL
      SELECT 'article_drafts' AS source_table,
        COUNT(*) AS total,
        SUM(CASE WHEN COALESCE(image_search_completed, 0) = 1 THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN image_search_status = 'ready' AND image_url IS NOT NULL AND image_url != '' THEN 1 ELSE 0 END) AS ready,
        SUM(CASE WHEN image_search_status = 'failed' THEN 1 ELSE 0 END) AS failed,
        SUM(CASE WHEN image_search_provider = 'apify' THEN 1 ELSE 0 END) AS apify
      FROM article_drafts WHERE status != 'archived'
    )
  `).all();
  return json({ ok: true, provider: "apify", strategy: "one_article_one_photo", tables: result.results ?? [] });
}

// Une image "source" (RSS) peut etre techniquement valide (URL correcte, kind autorise)
// tout en portant le bandeau/logo de la chaine d'origine (BFMTV, RFI, France 24, Futura...).
// Ce repair cible specifiquement ces images deja en base, que adminEditorialRepairExisting
// ne touche pas puisqu'elles sont considerees "conformes".
let mediaLogoHelpersPromise: Promise<{
  isMediaWithLogoName: (sourceName?: string) => boolean;
  isFromBlockedImageDomain: (url: string) => boolean;
}> | null = null;

async function getMediaLogoHelpers() {
  if (!mediaLogoHelpersPromise) {
    mediaLogoHelpersPromise = (async () => {
      const { isMediaWithLogo } = await import("./media/image-resolver");
      const { isFromBlockedDomain } = await import("./media/image-search");
      return { isMediaWithLogoName: isMediaWithLogo, isFromBlockedImageDomain: isFromBlockedDomain };
    })();
  }
  return mediaLogoHelpersPromise;
}

async function adminRepairBrandedImages(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const body = await readJson<{
    dryRun?: boolean;
    limit?: number;
    category?: string;
  }>(context.request);

  const dryRun = body.dryRun !== false;
  const limit = typeof body.limit === "number" ? Math.max(1, Math.min(body.limit, 100)) : 20;
  const categoryFilter = body.category?.trim();

  const env = context.env;
  await ensureEditorialMediaSchema(env);
  await ensureArticlesSchema(env);

  const { isMediaWithLogoName, isFromBlockedImageDomain } = await getMediaLogoHelpers();

  function isBranded(imageUrl?: string | null, imageSource?: string | null) {
    if (!imageUrl) return false;
    if (isMediaWithLogoName(imageSource ?? undefined)) return true;
    return isFromBlockedImageDomain(imageUrl);
  }

  // Table articles (publiees)
  let articlesQuery = "SELECT * FROM articles WHERE status = 'published' AND image_url IS NOT NULL AND image_url != ''";
  const articlesParams: any[] = [];
  if (categoryFilter) {
    articlesQuery += " AND LOWER(REPLACE(REPLACE(category,'É','e'),'é','e')) = LOWER(REPLACE(REPLACE(?,'É','e'),'é','e'))";
    articlesParams.push(normalizeCategorySlug(categoryFilter));
  }
  const articleRows = (await env.DB.prepare(articlesQuery).bind(...articlesParams).all<ArticleRow>()).results ?? [];

  // Table article_drafts (publiees)
  let draftsQuery = "SELECT * FROM article_drafts WHERE status = 'published' AND image_url IS NOT NULL AND image_url != ''";
  const draftsParams: any[] = [];
  if (categoryFilter) {
    draftsQuery += " AND LOWER(REPLACE(REPLACE(category,'É','e'),'é','e')) = LOWER(REPLACE(REPLACE(?,'É','e'),'é','e'))";
    draftsParams.push(normalizeCategorySlug(categoryFilter));
  }
  const draftRows = (await env.DB.prepare(draftsQuery).bind(...draftsParams).all<ClusterDraftRow>()).results ?? [];

  const articleCandidates = articleRows.filter((row) => isBranded(row.image_url, row.image_source));
  const draftCandidates = draftRows.filter((row) => isBranded(row.image_url, row.image_source));

  const targets = [...articleCandidates.map((row) => ({ table: "articles" as const, row })), ...draftCandidates.map((row) => ({ table: "article_drafts" as const, row }))]
    .slice(0, limit);

  const report: any[] = [];
  let repaired = 0;
  let stillBranded = 0;

  for (const target of targets) {
    const row = target.row as any;
    const before = { imageUrl: row.image_url, imageSource: row.image_source, imageKind: row.image_kind };

    const tags = target.table === "articles"
      ? parseJsonField<string[]>(row.tags_json, [])
      : (typeof row.tags === "string" ? row.tags.split(",").map((t: string) => t.trim()).filter(Boolean) : []);

    let resolvedImage = await repairImageForArticle(env, {
      id: row.id,
      title: row.title,
      category: row.category ?? "france",
      tags,
      sourceUrl: row.source_url || undefined,
      clusterId: target.table === "article_drafts" ? (row.cluster_id ? Number(row.cluster_id) : undefined) : undefined,
    });

    // Repli : aucune image pertinente trouvee via recherche (Wikimedia/Openverse) pour
    // un titre d'actualite tres specifique -> on garantit tout de meme un remplacement
    // propre via la banque de stock locale par theme (jamais de logo/bandeau de chaine).
    if (!resolvedImage || !resolvedImage.imageUrl || isBranded(resolvedImage.imageUrl, resolvedImage.imageSource)) {
      try {
        const { resolveBestArticleImage } = await import("./media/image-resolver");
        const fallbackResolution = await resolveBestArticleImage({
          title: row.title,
          category: row.category ?? "france",
          tags,
          slug: row.slug,
          excerpt: row.excerpt,
        }, env);

        if (fallbackResolution.imageUrl && !isBranded(fallbackResolution.imageUrl, fallbackResolution.imageSource)) {
          resolvedImage = {
            imageUrl: fallbackResolution.imageUrl,
            imageAlt: fallbackResolution.imageAlt,
            imageCredit: fallbackResolution.imageCredit,
            imageSource: fallbackResolution.imageSource,
            imageKind: fallbackResolution.imageKind,
          };
        }
      } catch {
        // Repli echoue silencieusement : traite comme non repare ci-dessous.
      }
    }

    if (resolvedImage && resolvedImage.imageUrl && !isBranded(resolvedImage.imageUrl, resolvedImage.imageSource)) {
      report.push({
        table: target.table,
        id: row.id,
        title: row.title,
        before,
        after: resolvedImage,
      });

      if (!dryRun) {
        if (target.table === "articles") {
          await env.DB.prepare(`
            UPDATE articles SET image_url = ?, image_alt = ?, image_credit = ?, image_source = ?, image_kind = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(resolvedImage.imageUrl, resolvedImage.imageAlt ?? null, resolvedImage.imageCredit ?? null, resolvedImage.imageSource ?? null, resolvedImage.imageKind, row.id).run();
        } else {
          await env.DB.prepare(`
            UPDATE article_drafts SET image_url = ?, image_alt = ?, image_credit = ?, image_source = ?, image_kind = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND COALESCE(featured_image_locked, 0) = 0
          `).bind(resolvedImage.imageUrl, resolvedImage.imageAlt ?? null, resolvedImage.imageCredit ?? null, resolvedImage.imageSource ?? null, resolvedImage.imageKind, row.id).run();
        }
      }

      repaired++;
    } else {
      stillBranded++;
      report.push({
        table: target.table,
        id: row.id,
        title: row.title,
        before,
        after: null,
        reason: "Aucune image de remplacement propre trouvee",
      });
    }
  }

  return json({
    ok: true,
    dryRun,
    totalBrandedFound: articleCandidates.length + draftCandidates.length,
    processed: targets.length,
    repaired,
    stillBranded,
    report,
  });
}

async function adminEditorialRepairArticle(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const body = await readJson<{
    dryRun?: boolean;
    repairContent?: boolean;
    repairImages?: boolean;
    publishIfValid?: boolean;
  }>(context.request);

  const request = new Request(context.request.url, {
    method: "POST",
    headers: context.request.headers,
    body: JSON.stringify({
      dryRun: body.dryRun === true,
      limit: 1,
      articleId: context.params.id,
      repairContent: body.repairContent !== false,
      repairImages: body.repairImages !== false,
      publishIfValid: body.publishIfValid === true,
      timeBudgetMs: 100_000,
    }),
  });

  return adminEditorialRepairExisting({ ...context, request });
}

async function adminEditorialRecalculateArticle(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  await ensureArticlesSchema(context.env);
  await ensureGenerationTrackingColumns(context.env);
  await ensurePublicationStatusColumns(context.env);

  const existing = await getArticleRowById(context.env, context.params.id);
  const draft = existing ? undefined : await getDraftRowById(context.env, context.params.id);

  if (!existing && !draft) {
    return json({ ok: false, error: "Article introuvable" }, 404);
  }

  const report = existing
    ? buildArticlePublicationReport({
      title: existing.title,
      slug: existing.slug,
      excerpt: existing.excerpt,
      category: existing.category,
      content: existing.content,
      imageUrl: existing.image_url,
      imageKind: normalizeImageKindValue(existing.image_kind, Boolean(existing.image_url)),
      score: existing.score,
    })
    : buildArticlePublicationReport({
      title: draft?.title,
      slug: draft?.slug,
      excerpt: draft?.excerpt,
      category: draft?.category,
      content: draft?.content,
      imageUrl: draft?.image_url,
      imageKind: normalizeImageKindValue(draft?.image_kind, Boolean(draft?.image_url)),
      score: draft?.quality_score,
    });

  const blockedReason = report.valid ? null : report.reasons.join(", ");

  if (existing) {
    await context.env.DB.prepare("UPDATE articles SET publication_blocked_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(blockedReason, existing.id)
      .run();
  } else if (draft) {
    await context.env.DB.prepare("UPDATE article_drafts SET publication_blocked_reason = ?, content_length = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(blockedReason, report.contentLength, Number(draft.id))
      .run();
  }

  console.log(JSON.stringify({ event: "recalculate_article_compliance", id: context.params.id, report }));
  return json({ ok: true, id: context.params.id, report });
}

async function adminEditorialRepairExisting(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, success: false, stage: "repair_articles", error: "Unauthorized", details: {}, durationMs: 0 }, 401);
  }

  const startedAt = Date.now();

  const body = await readJson<{
    dryRun?: boolean;
    limit?: number;
    category?: string;
    repairContent?: boolean;
    repairImages?: boolean;
    publishIfValid?: boolean;
    timeBudgetMs?: number;
    articleId?: string | number;
  }>(context.request);

  const dryRun = body.dryRun !== false;
  const limit = typeof body.limit === "number" ? Math.max(1, Math.min(body.limit, 100)) : 10;
  const categoryFilter = body.category?.trim();
  const articleIdFilter = body.articleId !== undefined ? String(body.articleId) : undefined;
  const repairContent = body.repairContent !== false;
  const repairImages = body.repairImages !== false;
  const publishIfValid = body.publishIfValid === true;
  // Budget temps global : la route repond TOUJOURS avant ce delai (rapport partiel si besoin).
  const timeBudgetMs = typeof body.timeBudgetMs === "number"
    ? Math.max(5_000, Math.min(body.timeBudgetMs, 240_000))
    : 60_000;
  const deadlineAt = startedAt + timeBudgetMs;

  console.log(JSON.stringify({
    stage: "repair_articles",
    event: "repair_start",
    dryRun,
    limit,
    category: categoryFilter ?? null,
    articleId: articleIdFilter ?? null,
    repairContent,
    repairImages,
    publishIfValid,
    timeBudgetMs,
  }));

  const env = context.env;

  try {
  await ensureEditorialMediaSchema(env);
  await ensureArticlesSchema(env);
  await ensureGenerationTrackingColumns(env);

  // Ensure publication_blocked_reason column exists in articles
  const articleCols = await getTableColumns(env, "articles");
  await ensureColumn(env, "articles", articleCols, "publication_blocked_reason", "TEXT");

  // Helper to check conformity
  function isConforming(content: string, imageUrl: string | null, imageKind: string | null, status: string, qualityScore?: number | null) {
    if (status !== 'published') return false;
    if ((content ?? '').trim().length < MIN_PUBLISHED_ARTICLE_CHARACTERS) return false;
    if (!imageUrl || imageUrl.trim() === '') return false;
    return allowedPublicImageKinds.includes(imageKind as any);
  }

  // 1. Fetch from articles
  let articlesQuery = "SELECT * FROM articles";
  const articlesParams: any[] = [];
  if (categoryFilter) {
    articlesQuery += " WHERE LOWER(REPLACE(REPLACE(category,'É','e'),'é','e')) = LOWER(REPLACE(REPLACE(?,'É','e'),'é','e'))";
    articlesParams.push(normalizeCategorySlug(categoryFilter));
  }
  articlesQuery += " ORDER BY COALESCE(published_at, created_at) DESC";
  const articlesResult = await env.DB.prepare(articlesQuery).bind(...articlesParams).all<ArticleRow>();
  const articlesList = articlesResult.results ?? [];

  // 2. Fetch from drafts
  let draftsQuery = "SELECT * FROM article_drafts";
  const draftsParams: any[] = [];
  if (categoryFilter) {
    draftsQuery += " WHERE LOWER(REPLACE(REPLACE(category,'É','e'),'é','e')) = LOWER(REPLACE(REPLACE(?,'É','e'),'é','e'))";
    draftsParams.push(normalizeCategorySlug(categoryFilter));
  }
  draftsQuery += " ORDER BY COALESCE(published_at, created_at) DESC";
  const draftsResult = await env.DB.prepare(draftsQuery).bind(...draftsParams).all<ClusterDraftRow>();
  const draftsList = draftsResult.results ?? [];

  // Merge and filter for non-conforming
  const candidates: any[] = [];
  for (const row of articlesList) {
    if (articleIdFilter && String(row.id) !== articleIdFilter) {
      continue;
    }
    const content = row.content ?? "";
    const imageUrl = row.image_url ?? null;
    const imageKind = row.image_kind ?? null;
    const status = row.status ?? "draft";
    if (!isConforming(content, imageUrl, imageKind, status, (row as any).quality_score) || hasMalformedStructuredContent(row)) {
      candidates.push({
        sourceTable: "articles",
        rawRow: row,
        id: row.id,
        title: row.title,
        slug: row.slug,
        status,
        content,
        imageUrl,
        imageKind,
        introduction: row.introduction ?? null,
        sectionsJson: row.sections_json ?? null,
        keyTakeawaysJson: row.key_takeaways_json ?? null,
        publicationBlockedReason: (row as any).publication_blocked_reason ?? null,
      });
    }
  }

  for (const row of draftsList) {
    if (articleIdFilter && String(row.id) !== articleIdFilter) {
      continue;
    }
    const content = row.content ?? "";
    const imageUrl = row.image_url ?? null;
    const imageKind = row.image_kind ?? null;
    const status = row.status ?? "draft";
    if (!isConforming(content, imageUrl, imageKind, status, row.quality_score) || hasMalformedStructuredContent(row)) {
      candidates.push({
        sourceTable: "article_drafts",
        rawRow: row,
        id: row.id!,
        title: row.title,
        slug: row.slug,
        status,
        content,
        imageUrl,
        imageKind,
        introduction: row.introduction ?? null,
        sectionsJson: row.sections_json ?? null,
        keyTakeawaysJson: row.key_takeaways_json ?? null,
        publicationBlockedReason: row.publication_blocked_reason ?? null,
      });
    }
  }

  // Sort by date desc
  candidates.sort((a, b) => {
    const dateA = new Date(a.rawRow.published_at ?? a.rawRow.created_at ?? 0).getTime();
    const dateB = new Date(b.rawRow.published_at ?? b.rawRow.created_at ?? 0).getTime();
    return dateB - dateA;
  });

  // Archivés et refusés à la relecture : réparables un par un, jamais en lot ni publiés d'ici.
  const discarded = (status: unknown) => ["archived", "review_rejected"].includes(String(status));
  const targets = candidates.filter((candidate) => articleIdFilter || !discarded(candidate.status)).slice(0, limit);
  const reports: any[] = [];
  const failures: Array<{ slug: string; step: string; reason: string }> = [];
  let stoppedEarly = false;
  let tooShortCount = 0;
  let contentRepairedCount = 0;
  let imageRepairedCount = 0;
  let skippedCount = 0;
  // Circuit breaker : des qu'OpenRouter repond 401/402/403, plus aucun appel LLM
  // n'est tente pour les candidats suivants (ils echoueraient tous pareil).
  let openRouterOutage: string | null = null;

  for (const candidate of targets) {
    if (Date.now() > deadlineAt) {
      stoppedEarly = true;
      break;
    }

    const title = candidate.title;
    const slug = candidate.slug;
    const statusBefore = candidate.status;
    const contentLengthBefore = (candidate.content ?? "").trim().length;
    const imageKindBefore = candidate.imageKind;
    const imageUrlBefore = candidate.imageUrl;
    const publicationBlockedReasonBefore = candidate.publicationBlockedReason;

    let currentContent = candidate.content ?? "";
    let currentExcerpt = candidate.rawRow.excerpt ?? candidate.rawRow.chapo ?? "";
    let currentIntroduction = candidate.introduction ?? null;
    let currentSectionsJson = candidate.sectionsJson ?? null;
    let currentKeyTakeawaysJson = candidate.keyTakeawaysJson ?? null;
    let currentConclusion = candidate.rawRow.conclusion ?? null;
    let currentImageUrl = candidate.imageUrl;
    let currentImageKind = candidate.imageKind;
    let currentStatus = candidate.status;
    let currentBlockedReason = candidate.publicationBlockedReason;

    // 1. Repair/normalize the complete content with one structured model call.
    let contentRepaired = false;
    const needsStructuredRepair = hasMalformedStructuredContent({
      title,
      excerpt: currentExcerpt,
      content: currentContent,
      sections_json: currentSectionsJson,
      introduction: currentIntroduction,
      key_takeaways_json: currentKeyTakeawaysJson,
    });
    if (repairContent && needsStructuredRepair) {
      tooShortCount++;
      if (openRouterOutage) {
        skippedCount++;
        failures.push({ slug, step: "repair_structured_content", reason: `Ignore : API modèle indisponible (${openRouterOutage})` });
      } else {
        try {
          const normalized = await repairStructuredContentLlm(env, {
            title,
            category: candidate.rawRow.category ?? "france",
            excerpt: currentExcerpt,
            content: currentContent,
          }, { deadlineAt: deadlineAt - 5_000, ref: slug });
          if (normalized) {
            currentContent = normalized.content;
            currentExcerpt = normalized.data.excerpt;
            currentIntroduction = normalized.data.introduction;
            currentSectionsJson = normalized.sectionsJson;
            currentKeyTakeawaysJson = JSON.stringify(normalized.data.keyTakeaways);
            currentConclusion = normalized.data.conclusion;
            contentRepaired = true;
            contentRepairedCount++;
          } else {
            failures.push({ slug, step: "repair_structured_content", reason: "Réponse modèle absente ou non conforme" });
          }
        } catch (err) {
          const reason = err instanceof Error ? err.message : "Erreur inconnue";
          if (isOpenRouterOutage(err)) {
            openRouterOutage = reason;
          }
          failures.push({ slug, step: "repair_structured_content", reason });
          console.error("Content repair failed for candidate:", slug, err);
        }
      }
    }

    // 2. Repair image if stock/fallback/missing
    let imageRepaired = false;
    if (repairImages && Date.now() <= deadlineAt && (!currentImageUrl || currentImageKind === "stock" || currentImageKind === "fallback")) {
      try {
        const resolvedImage = await repairImageForArticle(env, {
          id: candidate.id,
          title,
          category: candidate.rawRow.category ?? "france",
          tags: Array.isArray(candidate.rawRow.tags)
            ? candidate.rawRow.tags
            : typeof candidate.rawRow.tags === "string"
              ? (candidate.rawRow.tags as string).split(",").map(t => t.trim()).filter(Boolean)
              : [],
          sourceUrl: candidate.rawRow.source_url || undefined,
          clusterId: candidate.rawRow.cluster_id ? Number(candidate.rawRow.cluster_id) : undefined,
        });

        if (resolvedImage && resolvedImage.imageUrl) {
          currentImageUrl = resolvedImage.imageUrl;
          currentImageKind = resolvedImage.imageKind;
          imageRepaired = true;
          imageRepairedCount++;
        } else {
          failures.push({ slug, step: "repair_image", reason: "Aucune image conforme trouvee" });
        }
      } catch (err) {
        failures.push({ slug, step: "repair_image", reason: err instanceof Error ? err.message : "Erreur inconnue" });
        console.error("Image repair failed for candidate:", slug, err);
      }
    }

    // 3. Determine publishability & status
    const currentLength = currentContent.trim().length;
    let isNowConforming = false;
    let willPublish = false;

    if (currentLength < MIN_PUBLISHED_ARTICLE_CHARACTERS) {
      currentBlockedReason = "content_too_short";
    } else if (!currentImageUrl || currentImageUrl.trim() === "") {
      currentBlockedReason = "missing_image";
    } else if (!allowedPublicImageKinds.includes(currentImageKind as any)) {
      currentBlockedReason = "invalid_image_kind";
    } else {
      currentBlockedReason = null;
      isNowConforming = true;
      if (publishIfValid && !discarded(candidate.status)) {
        // Un article hors ligne garde son statut ici : il n'est publié qu'après les contrôles, plus bas.
        willPublish = candidate.status !== "published";
      }
    }

    // If still not conforming, do not publish
    if (!isNowConforming) {
      if (candidate.status === "published") {
        currentStatus = "draft";
      }
    }

    // Persist changes if not dryRun
    if (!dryRun) {
      // Un article redevenu conforme repasse au score minimum publiable (70) :
      // sinon le garde-fou quality_score < 70 bloquerait sa publication.
      const conformingFlag = isNowConforming ? 1 : 0;

      if (candidate.sourceTable === "articles") {
        await env.DB.prepare(`
          UPDATE articles
          SET excerpt = ?, content = ?, introduction = ?, sections_json = ?, key_takeaways_json = ?, conclusion = ?, content_schema_version = 1,
              image_url = ?, image_kind = ?, status = ?, publication_blocked_reason = ?, updated_at = CURRENT_TIMESTAMP,
              quality_score = CASE WHEN ? = 1 THEN MAX(COALESCE(quality_score, 0), 70) ELSE quality_score END,
              published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, CURRENT_TIMESTAMP) ELSE published_at END
          WHERE id = ?
        `).bind(currentExcerpt, currentContent, currentIntroduction, currentSectionsJson, currentKeyTakeawaysJson, currentConclusion, currentImageUrl, currentImageKind, currentStatus, currentBlockedReason, conformingFlag, currentStatus, String(candidate.id)).run();
      } else {
        await env.DB.prepare(`
          UPDATE article_drafts
          SET excerpt = ?, content = ?, introduction = ?, sections_json = ?, key_takeaways_json = ?, conclusion = ?, content_schema_version = 1,
              image_url = ?, image_kind = ?, status = ?, publication_blocked_reason = ?, content_length = ?, updated_at = CURRENT_TIMESTAMP,
              quality_score = CASE WHEN ? = 1 THEN MAX(COALESCE(quality_score, 0), 70) ELSE quality_score END,
              published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, CURRENT_TIMESTAMP) ELSE published_at END
          WHERE id = ?
        `).bind(currentExcerpt, currentContent, currentIntroduction, currentSectionsJson, currentKeyTakeawaysJson, currentConclusion, currentImageUrl, currentImageKind, currentStatus, currentBlockedReason, currentLength, conformingFlag, currentStatus, Number(candidate.id)).run();
      }

      if (willPublish) {
        // Mêmes contrôles que toute publication : droits de l'image, doublons, sujets sensibles, faits.
        const table = candidate.sourceTable === "articles" ? "articles" : "article_drafts";
        if (table === "articles") {
          const check = await validatePublicArticle(env, { id: String(candidate.id), content: currentContent, imageUrl: currentImageUrl, imageKind: currentImageKind, sourceTable: "articles" });
          currentBlockedReason = check.valid ? null : check.reason ?? "validation";
        } else {
          const stored = await getDraftRowById(env, String(candidate.id));
          const check = stored ? await validateDraftForPublication(env, stored) : null;
          currentBlockedReason = check?.ok ? null : check?.reason ?? "validation";
        }
        willPublish = currentBlockedReason === null;
        if (willPublish) currentStatus = "published";
        await env.DB.prepare(`UPDATE ${table} SET status = ?, publication_blocked_reason = ?, published_at = CASE WHEN ? = 1 THEN COALESCE(published_at, CURRENT_TIMESTAMP) ELSE published_at END WHERE id = ?`)
          .bind(currentStatus, currentBlockedReason, willPublish ? 1 : 0, table === "articles" ? String(candidate.id) : Number(candidate.id)).run();
        if (willPublish) publicationCommitted();
        else isNowConforming = false;
      }
    }

    reports.push({
      title,
      slug,
      status: currentStatus,
      contentLengthBefore,
      contentLengthAfter: currentLength,
      contentRepaired,
      imageRepaired,
      imageKindBefore,
      imageKindAfter: currentImageKind,
      imageUrlBefore,
      imageUrlAfter: currentImageUrl,
      publicationBlockedReasonBefore,
      publicationBlockedReasonAfter: currentBlockedReason,
      publicConforming: isNowConforming,
      wouldPublish: willPublish,
    });
  }

  const repairedCount = reports.filter(r => r.publicConforming).length;
  const blockedCount = reports.filter(r => !r.publicConforming).length;

  const reasons: Record<string, number> = {};
  for (const r of reports) {
    if (r.publicationBlockedReasonAfter) {
      reasons[r.publicationBlockedReasonAfter] = (reasons[r.publicationBlockedReasonAfter] || 0) + 1;
    }
  }

  const durationMs = Date.now() - startedAt;

  console.log(JSON.stringify({
    stage: "repair_articles",
    event: "repair_finish",
    dryRun,
    durationMs,
    candidatesTotal: candidates.length,
    analyzedCount: reports.length,
    tooShortCount,
    contentRepairedCount,
    imageRepairedCount,
    repairedCount,
    blockedCount,
    skippedCount,
    failedCount: failures.length,
    stoppedEarly,
    openRouterOutage,
    success: true,
  }));

  return json({
    ok: true,
    success: true,
    stage: "repair_articles",
    dryRun,
    durationMs,
    timeBudgetMs,
    stoppedEarly,
    openRouterOutage,
    candidatesTotal: candidates.length,
    processedCount: reports.length,
    analyzedCount: reports.length,
    tooShortCount,
    contentRepairedCount,
    imageRepairedCount,
    repairedCount,
    blockedCount,
    skippedCount,
    failedCount: failures.length,
    failures,
    reasons,
    details: reports
  });
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    console.error(JSON.stringify({
      stage: "repair_articles",
      event: "repair_crash",
      durationMs,
      success: false,
      error: message,
    }));
    return json({
      ok: false,
      success: false,
      stage: "repair_articles",
      error: message,
      details: {},
      durationMs,
    }, 500);
  }
}

async function runOpenRouterModelTest(env: Env, model: string) {
  const startedAt = Date.now();
  try {
    const call = await openRouterChatOnce(env, model, {
      systemPrompt: "Tu reponds en un seul mot.",
      userPrompt: "Reponds uniquement : OK",
      maxTokens: 400,
      temperature: 0,
      timeoutMs: 20_000,
      stage: "openrouter_diagnostic",
      ref: model,
    });
    return {
      ok: true,
      model,
      status: call.status,
      durationMs: call.durationMs,
      contentLength: call.text.length,
      sample: call.text.slice(0, 80),
    };
  } catch (error) {
    return {
      ok: false,
      model,
      status: error instanceof OpenRouterError ? error.status ?? null : null,
      durationMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : "Erreur inconnue",
    };
  }
}

/** Etat du moteur IA gratuit : consommation du jour et des 7 derniers jours. */
async function adminAiStatus(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const env = context.env;
  const [today, history] = await Promise.all([neuronsUsedToday(env.DB), usageSummary(env.DB, 7)]);
  const recent = await env.DB.prepare("SELECT model, stage, ok, chars, error, created_at FROM llm_calls ORDER BY id DESC LIMIT 15").all().catch(() => ({ results: [] }));
  return json({
    ok: true,
    engine: env.AI ? "workers-ai" : "aucun",
    openRouterOptional: Boolean(env.OPENROUTER_API_KEY),
    serperOptional: Boolean((env as Env & { SERPER_API_KEY?: string }).SERPER_API_KEY),
    models: { write: workersAiModels(env, "openrouter_generation"), review: workersAiModels(env, "editorial_review"), assist: workersAiModels(env, "article_question") },
    today: { neurons: Math.round(today.used), limit: workersAiDailyLimit(env), exhausted: today.exhausted },
    history,
    recentCalls: recent.results ?? [],
  });
}

/** Appel reel court sur chaque niveau (redaction, relecture, assistant). */
async function adminAiTest(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const results: Record<string, unknown> = {};
  for (const stage of ["ai_test_write", "editorial_review", "article_question"]) {
    const startedAt = Date.now();
    try {
      const result = await openRouterChat(context.env, {
        systemPrompt: "Tu es journaliste. Reponds en francais, en texte brut.",
        userPrompt: "En deux phrases, explique ce qu'est une election de mi-mandat.",
        maxTokens: 200,
        temperature: 0.3,
        timeoutMs: 40_000,
        stage,
      });
      results[stage] = { ok: true, model: result.model, durationMs: Date.now() - startedAt, text: result.text.slice(0, 300) };
    } catch (error) {
      results[stage] = { ok: false, durationMs: Date.now() - startedAt, error: error instanceof Error ? error.message : String(error) };
    }
  }
  return json({ ok: Object.values(results).every((value) => (value as { ok: boolean }).ok), results });
}

// Route de test dediee : presence des variables, etat de la cle (credits) et
// vrai appel court sur le modele principal + le modele fallback.
async function adminOpenRouterDiagnostic(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const env = context.env;
  const startedAt = Date.now();
  const primaryModel = getOpenRouterModel(env);
  const fallbackModel = getOpenRouterFallbackModel(env);

  const result: Record<string, unknown> = {
    ok: false,
    stage: "openrouter_diagnostic",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    hasApiKey: Boolean(env.OPENROUTER_API_KEY),
    model: primaryModel,
    fallbackModel,
    keyInfo: null,
    primaryTest: null,
    fallbackTest: null,
  };

  if (!env.OPENROUTER_API_KEY) {
    result.error = "OPENROUTER_API_KEY absente des secrets Cloudflare du Worker.";
    result.durationMs = Date.now() - startedAt;
    console.error(JSON.stringify({ stage: "openrouter_diagnostic", event: "missing_key", success: false }));
    return json(result, 200);
  }

  // 1. Etat de la cle : credits utilises / limite restante.
  try {
    const keyResponse = await fetch("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}` },
      signal: AbortSignal.timeout(10_000),
    });
    const keyBody = await keyResponse.json().catch(() => null) as {
      data?: { usage?: number; limit?: number | null; limit_remaining?: number | null; is_free_tier?: boolean };
    } | null;
    result.keyInfo = {
      status: keyResponse.status,
      valid: keyResponse.ok,
      usage: keyBody?.data?.usage ?? null,
      limit: keyBody?.data?.limit ?? null,
      limitRemaining: keyBody?.data?.limit_remaining ?? null,
      isFreeTier: keyBody?.data?.is_free_tier ?? null,
    };
  } catch (error) {
    result.keyInfo = {
      status: null,
      valid: false,
      error: error instanceof Error ? error.message : "Erreur inconnue",
    };
  }

  // 2. Vrai appel court sur le modele principal puis le fallback.
  result.primaryTest = await runOpenRouterModelTest(env, primaryModel);
  result.fallbackTest = fallbackModel !== primaryModel ? await runOpenRouterModelTest(env, fallbackModel) : null;

  const primaryOk = (result.primaryTest as { ok?: boolean })?.ok === true;
  const fallbackOk = (result.fallbackTest as { ok?: boolean } | null)?.ok === true;
  result.ok = primaryOk || fallbackOk;

  if (!result.ok) {
    result.error = (result.primaryTest as { error?: string })?.error ?? "Aucun modele OpenRouter fonctionnel.";
  }

  result.durationMs = Date.now() - startedAt;

  console.log(JSON.stringify({
    stage: "openrouter_diagnostic",
    event: "diagnostic_finish",
    durationMs: result.durationMs,
    primaryOk,
    fallbackOk,
    success: result.ok,
  }));

  return json(result, 200);
}

function getTodayParisDateStr() {
  const dateObj = new Date();
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  const parts = formatter.formatToParts(dateObj);
  const day = parts.find(p => p.type === 'day')?.value;
  const month = parts.find(p => p.type === 'month')?.value;
  const year = parts.find(p => p.type === 'year')?.value;
  return `${year}-${month}-${day}`; // YYYY-MM-DD
}

function isSameParisDate(dateText: string | null | undefined, targetDateStr: string) {
  if (!dateText) return false;
  try {
    const iso = dateText.includes("T") ? dateText : dateText.replace(" ", "T");
    const dateObj = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`);
    if (!Number.isFinite(dateObj.getTime())) return false;
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });
    const parts = formatter.formatToParts(dateObj);
    const day = parts.find(p => p.type === 'day')?.value;
    const month = parts.find(p => p.type === 'month')?.value;
    const year = parts.find(p => p.type === 'year')?.value;
    const dateStr = `${year}-${month}-${day}`; // YYYY-MM-DD
    return dateStr === targetDateStr;
  } catch {
    return false;
  }
}

async function getMissingEditorialTargets(env: Env, targetDateStr: string, targetPerCategory = 2) {
  interface ArticleQueryRow {
    title: string;
    slug: string;
    content?: string;
    category: string;
    image_url?: string | null;
    image_kind?: string | null;
    published_at?: string;
    status: string;
  }

  // Seuls les articles publiés autour du jour visé comptent : on borne la lecture
  // (index status + published_at) au lieu de relire toute la table à chaque passage.
  const target = new Date(`${targetDateStr}T12:00:00Z`);
  const windowStart = new Date(target.getTime() - 2 * 86_400_000).toISOString().slice(0, 10);
  const windowEnd = new Date(target.getTime() + 2 * 86_400_000).toISOString().slice(0, 10);
  const articlesRes = await env.DB.prepare(`
    SELECT title, slug, content, category, image_url, image_kind, published_at, status
    FROM articles
    WHERE status = 'published' AND published_at >= ? AND published_at < ?
  `).bind(windowStart, windowEnd).all<ArticleQueryRow>();
  const articles = articlesRes.results ?? [];

  // Les articles d'un lot de rattrapage ne prennent pas la place des actualités du jour.
  await ensureEditorialGuardColumns(env);
  const draftsRes = await env.DB.prepare(`
    SELECT title, slug, content, category, image_url, image_kind, published_at, status
    FROM article_drafts
    WHERE publication_batch IS NULL AND status = 'published' AND published_at >= ? AND published_at < ?
  `).bind(windowStart, windowEnd).all<ArticleQueryRow>();
  const drafts = draftsRes.results ?? [];

  const allPublished = new Map<string, ArticleQueryRow>();
  for (const a of articles) {
    allPublished.set(a.slug, a);
  }
  for (const d of drafts) {
    if (!allPublished.has(d.slug)) {
      allPublished.set(d.slug, d);
    }
  }

  const validPublishedList = [...allPublished.values()].filter(art => {
    const contentLength = (art.content ?? "").trim().length;
    const hasImage = Boolean(art.image_url && art.image_url.trim() !== "");
    const isImageConform = hasImage && art.image_kind && allowedPublicImageKinds.includes(art.image_kind as any);
    const dateMatch = isSameParisDate(art.published_at, targetDateStr);
    return contentLength >= MIN_PUBLISHED_ARTICLE_CHARACTERS && isImageConform && dateMatch;
  });

  const categoryTargetsMap = await categoryTargets(env.DB);
  const categoriesStats: Record<string, { target: number; publishedValid: number; missing: number }> = {};
  for (const cat of allowedCategories) {
    const target = targetPerCategory === 2 ? (categoryTargetsMap[cat] ?? 0) : targetPerCategory;
    categoriesStats[cat] = {
      target,
      publishedValid: 0,
      missing: target,
    };
  }

  for (const art of validPublishedList) {
    const cat = resolveCategory(art.category);
    if (cat) {
      categoriesStats[cat].publishedValid++;
      categoriesStats[cat].missing = Math.max(0, categoriesStats[cat].target - categoriesStats[cat].publishedValid);
    }
  }

  const publishedValidTotal = validPublishedList.length;
  const missingTotal = Object.values(categoriesStats).reduce((acc, c) => acc + c.missing, 0);

  return {
    date: targetDateStr,
    targetPerCategory,
    targetTotal: Object.values(categoriesStats).reduce((sum, item) => sum + item.target, 0),
    publishedValidTotal,
    publishedToday: [...allPublished.values()].filter(row=>isSameParisDate(row.published_at,targetDateStr)).length,
    missingTotal,
    categories: categoriesStats,
  };
}

async function validatePublicArticle(env: Env, article: { id?: string | number; content: string; imageUrl?: string | null; imageKind?: string | null; sourceTable: "articles" | "article_drafts" }) {
  const contentLength = (article.content ?? "").trim().length;

  if (contentLength < MIN_PUBLISHED_ARTICLE_CHARACTERS) {
    return { valid: false, contentLength, imageValid: false, reason: "content_too_short" };
  }

  const hasImage = Boolean(article.imageUrl && article.imageUrl.trim() !== "");
  if (!hasImage) {
    return { valid: false, contentLength, imageValid: false, reason: "missing_image" };
  }

  const isImageConform = article.imageKind && allowedPublicImageKinds.includes(article.imageKind as any);
  if (!isImageConform) {
    return { valid: false, contentLength, imageValid: false, reason: "invalid_image_kind" };
  }

  if (article.id === undefined || !(await hasPublicationPhoto(env.DB, article.sourceTable, article.id))) return { valid: false, contentLength, imageValid: false, reason: "PHOTO_RIGHTS_OR_HD_UNVERIFIED" };
  // Avant la relecture, payante elle aussi. Le texte est déjà enregistré par l'appelant.
  const hold = article.sourceTable === "articles" ? (await isHeldForFactCheck(env.DB, String(article.id)) ? "FACT_CHECK_REQUIRED" : null) : await publicationFactHold(env, Number(article.id));
  if (hold) return { valid: false, contentLength, imageValid: true, reason: hold };
  return { valid: true, contentLength, imageValid: true, reason: null };
}

// Cible automatique : 3 en France, 2 par autre rubrique, soit 15 par jour.
const DEFAULT_TARGET_PER_CATEGORY_PER_DAY = 2;
const MAX_GENERATIONS_PER_RUN = 2;
const MAX_REVIEWS_PER_RUN = 3;

async function runGenerateMissing(env: Env, options: {
  date?: string;
  targetPerCategory?: number;
  dryRun?: boolean;
  categories?: string[];
  forceGenerate?: boolean;
  forceImageResolve?: boolean;
  publishIfValid?: boolean;
}) {
  const dryRun = options.dryRun === true;
  const targetPerCategory = typeof options.targetPerCategory === "number" ? options.targetPerCategory : DEFAULT_TARGET_PER_CATEGORY_PER_DAY;
  const dateStr = options.date === "today" || !options.date ? getTodayParisDateStr() : options.date;
  const forceGenerate = options.forceGenerate !== false;
  const forceImageResolve = options.forceImageResolve !== false;
  const publishIfValid = options.publishIfValid !== false;

  await ensureEditorialMediaSchema(env);
  await ensureArticlesSchema(env);
  await ensureGenerationTrackingColumns(env);

  // Circuit breaker : au premier 401/402/403 OpenRouter, on arrete d'appeler le LLM
  // pour les clusters suivants et on remonte la cause exacte dans le rapport.
  let openRouterOutage: string | null = null;

  const initialTargets = await getMissingEditorialTargets(env, dateStr, targetPerCategory);
  // Créneau horaire ciblé sur une rubrique : la cible par rubrique (« une de plus que
  // l'existant ») ne doit pas être comparée au total publié toutes rubriques confondues
  // (7 × 1 < 11 bloquait toute rédaction dès que les rubriques étaient déséquilibrées).
  // Le plafond quotidien (HOURLY_ARTICLES_PER_DAY) est la seule limite globale.
  let remainingDaily = remainingDailyGenerations(initialTargets, Array.isArray(options.categories) && options.categories.length > 0, HOURLY_ARTICLES_PER_DAY);

  const categoriesBreakdown: Record<string, {
    target: number;
    before: number;
    generated: number;
    published: number;
    blocked: number;
    after: number;
    missing: number;
  }> = {};

  for (const cat of allowedCategories) {
    const catTarget = initialTargets.categories[cat];
    categoriesBreakdown[cat] = {
      target: catTarget.target,
      before: catTarget.publishedValid,
      generated: 0,
      published: 0,
      blocked: 0,
      after: catTarget.publishedValid,
      missing: catTarget.missing,
    };
  }

  const publishedArticlesReport: any[] = [];
  const blockedArticlesReport: any[] = [];
  let generationAttempts = 0;

  const categoriesToProcess: CategoryId[] = Array.isArray(options.categories)
    ? options.categories.map((c) => resolveCategory(String(c))).filter((c): c is CategoryId => Boolean(c))
    : [...allowedCategories];

  for (const categoryName of categoriesToProcess) {
    if (generationAttempts >= MAX_GENERATIONS_PER_RUN) break;
    const catSlug = normalizeCategorySlug(categoryName);
    const catTarget = categoriesBreakdown[categoryName];
    let missingCount = Math.min(catTarget.missing, remainingDaily);

    if (missingCount <= 0) {
      continue;
    }

    const clustersQuery = `
      SELECT c.id, c.main_title AS title
      FROM clusters c
      LEFT JOIN article_drafts d ON d.cluster_id = c.id AND d.status = 'published' AND LENGTH(d.content) >= ? AND d.image_url IS NOT NULL AND d.image_url != '' AND d.image_kind IN (${PUBLIC_IMAGE_KIND_SQL})
      WHERE c.created_at >= datetime('now','-2 days') AND (LOWER(c.category) = LOWER(?) OR c.category = ?) AND d.id IS NULL
      AND NOT EXISTS (SELECT 1 FROM article_drafts x WHERE x.cluster_id = c.id
        AND (x.status = 'review_rejected' OR COALESCE(x.generation_attempts, 0) >= 3
          -- Sujet déjà rédigé mais sans photo sous licence : le rattrapage retente la photo,
          -- le créneau passe à un autre sujet frais au lieu de bloquer dessus.
          OR x.publication_blocked_reason IN ('missing_image', 'PHOTO_RIGHTS_OR_HD_UNVERIFIED', 'FACT_CHECK_REQUIRED', 'FACT_CHECK_PENDING')))
      AND EXISTS (SELECT 1 FROM cluster_items ci JOIN raw_items r ON r.id = ci.raw_item_id
        WHERE ci.cluster_id = c.id AND datetime(r.published_at) BETWEEN datetime('now','-24 hours') AND datetime('now')
          )
      ORDER BY c.created_at DESC, c.score DESC
      LIMIT ?
    `;
    const clustersRes = await env.DB.prepare(clustersQuery).bind(Number(MIN_PUBLISHED_ARTICLE_CHARACTERS), catSlug, categoryName, Math.min(missingCount, MAX_GENERATIONS_PER_RUN - generationAttempts)).all<{ id: number; title: string }>();
    const clusters = clustersRes.results ?? [];

    for (const cluster of clusters) {
      generationAttempts++;
      catTarget.generated++;

      if (dryRun) {
        const simulatedLength = 11200;
        const simulatedImageKind = "opengraph";
        const simulatedImageUrl = `https://images.unsplash.com/photo-mock-simulated-${cluster.id}`;
        
        catTarget.published++;
        remainingDaily--;
        catTarget.after++;
        catTarget.missing = Math.max(0, catTarget.missing - 1);

        publishedArticlesReport.push({
          title: cluster.title,
          slug: `${cluster.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${cluster.id}`,
          category: categoryName,
          contentLength: simulatedLength,
          image_kind: simulatedImageKind,
          image_url: simulatedImageUrl,
        });
      } else if (openRouterOutage) {
        catTarget.blocked++;
        blockedArticlesReport.push({
          title: cluster.title,
          category: categoryName,
          reason: `OpenRouter indisponible : ${openRouterOutage}`,
          contentLength: 0,
          image_kind: "none",
        });
      } else {
        try {
          const genResult = await generateDraftForCluster(env, cluster.id, { force: true });
          if (!genResult.ok && [401, 402, 403].includes(genResult.errorStatus ?? 0)) {
            openRouterOutage = genResult.message;
          }
          if (genResult.ok && genResult.draftId) {
            const draft = await env.DB.prepare("SELECT * FROM article_drafts WHERE id = ?").bind(genResult.draftId).first<any>();
            if (draft) {
              let draftContent = draft.content ?? "";
              let draftExcerpt = draft.excerpt ?? "";
              let draftIntroduction = draft.introduction ?? null;
              let draftSectionsJson = draft.sections_json ?? null;
              let draftKeyTakeawaysJson = draft.key_takeaways_json ?? null;
              let draftConclusion = draft.conclusion ?? null;
              let draftImageUrl = draft.image_url ?? null;
              let draftImageKind = draft.image_kind ?? null;
              let draftImageAlt = draft.image_alt ?? "";
              let draftImageCredit = draft.image_credit ?? null;
              let draftImageSource = draft.image_source ?? null;

              if (forceGenerate && hasMalformedStructuredContent({
                title: draft.title,
                excerpt: draftExcerpt,
                content: draftContent,
                sections_json: draftSectionsJson,
                introduction: draftIntroduction,
                key_takeaways_json: draftKeyTakeawaysJson,
              })) {
                try {
                  const normalized = await repairStructuredContentLlm(env, {
                    title: draft.title,
                    category: draft.category || catSlug,
                    excerpt: draftExcerpt,
                    content: draftContent,
                  }, { ref: draft.slug });
                  if (normalized) {
                    draftContent = normalized.content;
                    draftExcerpt = normalized.data.excerpt;
                    draftIntroduction = normalized.data.introduction;
                    draftSectionsJson = normalized.sectionsJson;
                    draftKeyTakeawaysJson = JSON.stringify(normalized.data.keyTakeaways);
                    draftConclusion = normalized.data.conclusion;
                    await env.DB.prepare(`
                      UPDATE article_drafts
                      SET excerpt = ?, content = ?, introduction = ?, sections_json = ?, key_takeaways_json = ?, conclusion = ?, content_schema_version = 1, content_length = ?
                      WHERE id = ?
                    `).bind(draftExcerpt, draftContent, draftIntroduction, draftSectionsJson, draftKeyTakeawaysJson, draftConclusion, draftContent.trim().length, Number(draft.id)).run();
                  }
                } catch (repairErr) {
                  if (isOpenRouterOutage(repairErr)) {
                    openRouterOutage = repairErr.message;
                  } else {
                    throw repairErr;
                  }
                }
              }

              if (forceImageResolve && await needsLicensedPhoto(env,draft)) {
                const resolvedImage = await repairImageForArticle(env, {
                  id: draft.id,
                  title: draft.title,
                  category: draft.category || catSlug,
                  tags: typeof draft.tags === "string" ? draft.tags.split(",").map((t: string) => t.trim()).filter(Boolean) : [],
                  sourceUrl: draft.source_url || undefined,
                  clusterId: cluster.id,
                });
                if (resolvedImage && resolvedImage.imageUrl) {
                  draftImageUrl = resolvedImage.imageUrl;
                  draftImageKind = resolvedImage.imageKind;
                  draftImageAlt = resolvedImage.imageAlt;
                  draftImageCredit = resolvedImage.imageCredit ?? null;
                  draftImageSource = resolvedImage.imageSource ?? null;

                  await env.DB.prepare(`
                    UPDATE article_drafts
                    SET image_url = ?, image_kind = ?, image_alt = ?, image_credit = ?, image_source = ?
                    WHERE id = ?
                  `).bind(draftImageUrl, draftImageKind, draftImageAlt, draftImageCredit, draftImageSource, Number(draft.id)).run();
                }
              }

              // Les modeles gratuits ecrivent souvent 2 000 a 4 000 caracteres :
              // on fait completer l'article (2 passes max) avant de le juger trop court.
              for (let pass = 0; pass < 2 && draftContent.trim().length < MIN_PUBLISHED_ARTICLE_CHARACTERS; pass++) {
                const extension = await enrichDraftContent(env, { ...draft, content: draftContent });
                if (!extension.ok || !extension.content || extension.content.trim().length <= draftContent.trim().length) break;
                const addition = extension.content.slice(draftContent.length).trim();
                draftContent = extension.content;
                draftSectionsJson = appendSectionToJson(draftSectionsJson, pass === 0 ? "Contexte et perspectives" : "Ce qu’il faut suivre", addition);
                await env.DB.prepare(`
                  UPDATE article_drafts
                  SET content = ?, sections_json = ?, content_length = ?, quality_score = MAX(COALESCE(quality_score, 0), ?), updated_at = CURRENT_TIMESTAMP
                  WHERE id = ?
                `).bind(draftContent, draftSectionsJson, draftContent.trim().length, extension.qualityScore ?? 45, Number(draft.id)).run();
              }

              const validation = await validatePublicArticle(env, {
                id: draft.id,
                content: draftContent,
                imageUrl: draftImageUrl,
                imageKind: draftImageKind,
                sourceTable: "article_drafts",
              });

              let review = validation.valid && publishIfValid
                ? await reviewDraftBeforePublication(env, { ...draft, content: draftContent, excerpt: draftExcerpt })
                : null;
              // Un refus pour une erreur ponctuelle (date, fonction, media cite)
              // declenche une correction ciblee puis une seconde relecture.
              if (review?.status === "rejected") {
                const corrected = await correctDraftFromReview(env, { ...draft, content: draftContent }, formatReviewNotes(review.result));
                if (corrected) {
                  draftContent = corrected;
                  await saveCorrectedDraft(env, Number(draft.id), draftContent);
                  review = await reviewDraftBeforePublication(env, { ...draft, content: draftContent, excerpt: draftExcerpt });
                }
              }

              if (validation.valid && publishIfValid && review?.status === "approved") {
                const finalCheck = await validateDraftForPublication(env, { ...draft, content: draftContent, image_url: draftImageUrl ?? undefined, image_kind: draftImageKind ?? undefined, image_credit: draftImageCredit ?? undefined });
                if (!finalCheck.ok) {
                  await env.DB.prepare("UPDATE article_drafts SET publication_blocked_reason=? WHERE id=? AND status <> 'published'").bind(finalCheck.reason ?? "validation",draft.id).run();
                  continue;
                }
                const update = await env.DB.prepare(`
                  UPDATE article_drafts
                  SET status = 'published', published_at = CURRENT_TIMESTAMP, publication_blocked_reason = NULL
                  WHERE id = ? AND status <> 'published'
                `).bind(Number(draft.id)).run();
                if (!update.meta?.changes) continue;
                publicationCommitted();

                catTarget.published++;
                remainingDaily--;
                catTarget.after++;
                catTarget.missing = Math.max(0, catTarget.missing - 1);

                publishedArticlesReport.push({
                  title: draft.title,
                  slug: draft.slug,
                  category: categoryName,
                  contentLength: validation.contentLength,
                  image_kind: draftImageKind,
                  image_url: draftImageUrl,
                });
              } else if (review && review.status !== "approved") {
                // Refus : statut review_rejected deja pose. Indisponible : le brouillon
                // reste en draft et sera relu par autoPublishConformantDrafts.
                const blockedReason = review.status === "rejected"
                  ? `review_rejected: ${formatReviewNotes(review.result)}`
                  : `review_unavailable: ${review.error}`;
                if (review.status === "unavailable") {
                  await env.DB.prepare("UPDATE article_drafts SET status = 'draft', publication_blocked_reason = ? WHERE id = ?")
                    .bind(blockedReason.slice(0, 500), Number(draft.id)).run();
                }
                catTarget.blocked++;
                blockedArticlesReport.push({
                  title: draft.title,
                  category: categoryName,
                  reason: blockedReason,
                  contentLength: validation.contentLength,
                  image_kind: draftImageKind,
                });
              } else {
                const blockedReason = validation.reason || "blocked_by_user";
                await env.DB.prepare(`
                  UPDATE article_drafts
                  SET status = 'draft', publication_blocked_reason = ?
                  WHERE id = ?
                `).bind(blockedReason, Number(draft.id)).run();

                catTarget.blocked++;

                blockedArticlesReport.push({
                  title: draft.title,
                  category: categoryName,
                  reason: blockedReason,
                  contentLength: validation.contentLength,
                  image_kind: draftImageKind,
                });
              }
            } else {
              catTarget.blocked++;
              blockedArticlesReport.push({
                title: cluster.title,
                category: categoryName,
                reason: "generation_failed",
                contentLength: 0,
                image_kind: "none",
              });
            }
          } else {
            catTarget.blocked++;
            blockedArticlesReport.push({
              title: cluster.title,
              category: categoryName,
              reason: genResult.message || "generation_failed",
              contentLength: 0,
              image_kind: "none",
            });
          }
        } catch (err) {
          console.error("Failed to generate missing article:", cluster.id, err);
          catTarget.blocked++;
          blockedArticlesReport.push({
            title: cluster.title,
            category: categoryName,
            reason: err instanceof Error ? err.message : "unexpected_error",
            contentLength: 0,
            image_kind: "none",
          });
        }
      }
    }
  }

  const publishedBefore = initialTargets.publishedValidTotal;
  const publishedNow = publishedArticlesReport.length;
  const publishedAfter = publishedBefore + publishedNow;
  const missingAfter = Math.max(0, initialTargets.targetTotal - publishedAfter);

  console.log(JSON.stringify({
    stage: "generate_missing",
    event: "generate_finish",
    dryRun,
    date: dateStr,
    publishedNow,
    blockedCount: blockedArticlesReport.length,
    openRouterOutage,
    success: true,
  }));

  return {
    ok: true,
    dryRun,
    date: dateStr,
    targetPerCategory,
    targetTotal: initialTargets.targetTotal,
    publishedBefore,
    publishedNow,
    publishedAfter,
    missingAfter,
    openRouterOutage,
    categories: categoriesBreakdown,
    publishedArticles: publishedArticlesReport,
    blockedArticles: blockedArticlesReport,
  };
}

async function adminEditorialGenerateMissing(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const body = await readJson<{
    date?: string;
    targetPerCategory?: number;
    dryRun?: boolean;
    categories?: string[];
    forceGenerate?: boolean;
    forceImageResolve?: boolean;
    publishIfValid?: boolean;
  }>(context.request);

  // Endpoint manuel : par securite, dry-run par defaut sauf si dryRun:false est explicite.
  const result = await runGenerateMissing(context.env, {
    ...body,
    dryRun: body.dryRun !== false,
  });

  return json(result);
}

// ---------------------------------------------------------------------------
// Espace rédacteurs : comptes, dépôts d'articles (texte, photo, vidéo) et
// validation par le propriétaire. Le site web est le seul client autorisé
// (ADMIN_SECRET) ; il transmet l'identité du rédacteur après avoir vérifié sa
// session. Les fichiers sont envoyés directement du navigateur au Worker avec
// un jeton signé à durée limitée (pas de limite de taille côté Vercel).
// ---------------------------------------------------------------------------

type WriterRow = { id: string; name: string; email: string; password_hash: string; password_salt: string; active: number; created_at: string; last_login_at: string | null };
type SubmissionRow = {
  id: string; writer_id: string; title: string; excerpt: string; content: string; category: string;
  image_url: string | null; image_credit: string | null; image_alt: string | null;
  video_url: string | null; video_kind: string | null; status: string; review_note: string | null;
  article_id: string | null; article_slug: string | null; created_at: string; updated_at: string; submitted_at: string | null; published_at: string | null;
};

const WRITER_EDITABLE_STATUSES = new Set(["draft", "changes_requested"]);
const WRITER_IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const WRITER_VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
const WRITER_IMAGE_MAX_BYTES = 12 * 1024 * 1024;
const WRITER_VIDEO_MAX_BYTES = 95 * 1024 * 1024;

let writersSchemaPromise: Promise<void> | null = null;
async function ensureWritersSchema(env: Env) {
  if (!writersSchemaPromise) {
    writersSchemaPromise = (async () => {
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS writers (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, last_login_at TEXT
      )`).run();
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS writer_submissions (
        id TEXT PRIMARY KEY, writer_id TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', excerpt TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'france',
        image_url TEXT, image_credit TEXT, image_alt TEXT, video_url TEXT, video_kind TEXT,
        status TEXT NOT NULL DEFAULT 'draft', review_note TEXT, article_id TEXT, article_slug TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        submitted_at TEXT, published_at TEXT
      )`).run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_writer_submissions_writer ON writer_submissions (writer_id, updated_at)").run();
      const columns = await getTableColumns(env, "articles");
      await ensureColumn(env, "articles", columns, "video_url", "TEXT");
      await ensureColumn(env, "articles", columns, "author_name", "TEXT");
    })().catch((error) => {
      writersSchemaPromise = null;
      throw error;
    });
  }
  await writersSchemaPromise;
}

function base64Url(bytes: ArrayBuffer | Uint8Array) {
  const array = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (const byte of array) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hashWriterPassword(password: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100_000 }, key, 256);
  return base64Url(bits);
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

function publicWriter(row: WriterRow) {
  return { id: row.id, name: row.name, email: row.email, active: Boolean(row.active), createdAt: row.created_at, lastLoginAt: row.last_login_at };
}

function publicSubmission(row: SubmissionRow & { writer_name?: string | null }) {
  return {
    id: row.id, writerId: row.writer_id, writerName: row.writer_name ?? undefined, title: row.title, excerpt: row.excerpt, content: row.content,
    category: row.category, imageUrl: row.image_url, imageCredit: row.image_credit, imageAlt: row.image_alt,
    videoUrl: row.video_url, videoKind: row.video_kind, status: row.status, reviewNote: row.review_note,
    articleId: row.article_id, articleSlug: row.article_slug, createdAt: row.created_at, updatedAt: row.updated_at,
    submittedAt: row.submitted_at, publishedAt: row.published_at, characterCount: row.content.trim().length,
  };
}

/** Détecte une vidéo YouTube ou Vimeo et renvoie son URL d'intégration canonique. */
function normalizeVideoLink(value: string): { url: string; kind: string } | null {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.replace(/^www\.|^m\./, "");
    let id = "";
    if (host === "youtu.be") id = url.pathname.slice(1);
    else if (host.endsWith("youtube.com")) id = url.searchParams.get("v") ?? url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{6,})/)?.[1] ?? "";
    if (/^[\w-]{6,20}$/.test(id)) return { url: `https://www.youtube-nocookie.com/embed/${id}`, kind: "youtube" };
    if (host.endsWith("vimeo.com")) {
      const vimeo = url.pathname.match(/(\d{6,})/)?.[1];
      if (vimeo) return { url: `https://player.vimeo.com/video/${vimeo}`, kind: "vimeo" };
    }
  } catch { /* lien invalide */ }
  return null;
}

async function writerLogin(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  const body = await readJson<{ email?: string; password?: string }>(context.request).catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const row = await context.env.DB.prepare("SELECT * FROM writers WHERE email = ?").bind(email).first<WriterRow>();
  // Même temps de calcul que le compte existe ou non.
  const expected = row?.password_hash ?? "x".repeat(43);
  const computed = await hashWriterPassword(password, row?.password_salt ?? "absent");
  if (!row || !row.active || !constantTimeEqual(computed, expected)) return json({ ok: false, error: "Identifiants incorrects." }, 401);
  await context.env.DB.prepare("UPDATE writers SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?").bind(row.id).run();
  return json({ ok: true, writer: publicWriter(row) });
}

async function writersList(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  const rows = await context.env.DB.prepare(`
    SELECT w.*, (SELECT COUNT(*) FROM writer_submissions s WHERE s.writer_id = w.id AND s.status = 'published') AS published_count,
      (SELECT COUNT(*) FROM writer_submissions s WHERE s.writer_id = w.id AND s.status = 'submitted') AS pending_count
    FROM writers w ORDER BY w.created_at DESC
  `).all<WriterRow & { published_count: number; pending_count: number }>();
  return json({ ok: true, writers: (rows.results ?? []).map((row) => ({ ...publicWriter(row), publishedCount: row.published_count, pendingCount: row.pending_count })) });
}

async function writerCreate(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  const body = await readJson<{ name?: string; email?: string; password?: string }>(context.request).catch(() => null);
  const name = String(body?.name ?? "").trim().slice(0, 80);
  const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 120);
  const password = String(body?.password ?? "");
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "Nom ou e-mail invalide." }, 400);
  if (password.length < 10) return json({ ok: false, error: "Le mot de passe doit contenir au moins 10 caractères." }, 400);
  const exists = await context.env.DB.prepare("SELECT id FROM writers WHERE email = ?").bind(email).first();
  if (exists) return json({ ok: false, error: "Un rédacteur utilise déjà cet e-mail." }, 409);
  const id = crypto.randomUUID();
  const salt = base64Url(crypto.getRandomValues(new Uint8Array(16)));
  await context.env.DB.prepare("INSERT INTO writers (id, name, email, password_hash, password_salt) VALUES (?, ?, ?, ?, ?)")
    .bind(id, name, email, await hashWriterPassword(password, salt), salt).run();
  const row = await context.env.DB.prepare("SELECT * FROM writers WHERE id = ?").bind(id).first<WriterRow>();
  return json({ ok: true, writer: row ? publicWriter(row) : { id } }, 201);
}

async function writerUpdate(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  const body = await readJson<{ active?: boolean; password?: string; name?: string }>(context.request).catch(() => null);
  const row = await context.env.DB.prepare("SELECT * FROM writers WHERE id = ?").bind(context.params.id).first<WriterRow>();
  if (!row) return json({ ok: false, error: "Rédacteur introuvable." }, 404);
  if (typeof body?.active === "boolean") await context.env.DB.prepare("UPDATE writers SET active = ? WHERE id = ?").bind(body.active ? 1 : 0, row.id).run();
  if (typeof body?.name === "string" && body.name.trim().length >= 2) await context.env.DB.prepare("UPDATE writers SET name = ? WHERE id = ?").bind(body.name.trim().slice(0, 80), row.id).run();
  if (typeof body?.password === "string") {
    if (body.password.length < 10) return json({ ok: false, error: "Le mot de passe doit contenir au moins 10 caractères." }, 400);
    const salt = base64Url(crypto.getRandomValues(new Uint8Array(16)));
    await context.env.DB.prepare("UPDATE writers SET password_hash = ?, password_salt = ? WHERE id = ?").bind(await hashWriterPassword(body.password, salt), salt, row.id).run();
  }
  const updated = await context.env.DB.prepare("SELECT * FROM writers WHERE id = ?").bind(row.id).first<WriterRow>();
  return json({ ok: true, writer: updated ? publicWriter(updated) : null });
}

async function getSubmission(env: Env, id: string) {
  return env.DB.prepare("SELECT s.*, w.name AS writer_name FROM writer_submissions s LEFT JOIN writers w ON w.id = s.writer_id WHERE s.id = ?").bind(id).first<SubmissionRow & { writer_name: string | null }>();
}

async function submissionsList(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  const writerId = context.url.searchParams.get("writerId");
  const status = context.url.searchParams.get("status");
  const clauses: string[] = [];
  const values: string[] = [];
  if (writerId) { clauses.push("s.writer_id = ?"); values.push(writerId); }
  if (status) { clauses.push("s.status = ?"); values.push(status); }
  const rows = await context.env.DB.prepare(`
    SELECT s.*, w.name AS writer_name FROM writer_submissions s LEFT JOIN writers w ON w.id = s.writer_id
    ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
    ORDER BY CASE s.status WHEN 'submitted' THEN 0 ELSE 1 END, s.updated_at DESC LIMIT 200
  `).bind(...values).all<SubmissionRow & { writer_name: string | null }>();
  return json({ ok: true, submissions: (rows.results ?? []).map(publicSubmission) });
}

async function submissionGet(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  const row = await getSubmission(context.env, context.params.id);
  const writerId = context.url.searchParams.get("writerId");
  if (!row || (writerId && row.writer_id !== writerId)) return json({ ok: false, error: "Article introuvable." }, 404);
  return json({ ok: true, submission: publicSubmission(row) });
}

async function submissionCreate(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  const body = await readJson<{ writerId?: string; title?: string; category?: string }>(context.request).catch(() => null);
  const writer = await context.env.DB.prepare("SELECT * FROM writers WHERE id = ? AND active = 1").bind(String(body?.writerId ?? "")).first<WriterRow>();
  if (!writer) return json({ ok: false, error: "Rédacteur inconnu ou désactivé." }, 403);
  const id = crypto.randomUUID();
  await context.env.DB.prepare("INSERT INTO writer_submissions (id, writer_id, title, category) VALUES (?, ?, ?, ?)")
    .bind(id, writer.id, String(body?.title ?? "").slice(0, 200), normalizeCategorySlug(String(body?.category ?? "france"))).run();
  const row = await getSubmission(context.env, id);
  return json({ ok: true, submission: row ? publicSubmission(row) : { id } }, 201);
}

async function submissionUpdate(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  const body = await readJson<Record<string, unknown>>(context.request).catch(() => null);
  const row = await getSubmission(context.env, context.params.id);
  const asWriter = typeof body?.writerId === "string";
  if (!row || (asWriter && row.writer_id !== body?.writerId)) return json({ ok: false, error: "Article introuvable." }, 404);
  if (asWriter && !WRITER_EDITABLE_STATUSES.has(row.status)) return json({ ok: false, error: "Cet article est en relecture ou déjà publié : il n'est plus modifiable." }, 409);
  const text = (key: string, max: number, fallback: string | null) => (typeof body?.[key] === "string" ? String(body[key]).slice(0, max) : fallback);
  let videoUrl = row.video_url;
  let videoKind = row.video_kind;
  if (typeof body?.videoLink === "string") {
    if (!body.videoLink.trim()) { if (videoKind !== "file") { videoUrl = null; videoKind = null; } }
    else {
      const video = normalizeVideoLink(body.videoLink);
      if (!video) return json({ ok: false, error: "Lien vidéo non reconnu (YouTube ou Vimeo)." }, 400);
      videoUrl = video.url; videoKind = video.kind;
    }
  }
  if (body?.removeVideo === true) { videoUrl = null; videoKind = null; }
  const removeImage = body?.removeImage === true;
  await context.env.DB.prepare(`
    UPDATE writer_submissions SET title = ?, excerpt = ?, content = ?, category = ?, image_credit = ?, image_alt = ?,
      image_url = ?, video_url = ?, video_kind = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `).bind(
    text("title", 200, row.title) ?? "",
    text("excerpt", 600, row.excerpt) ?? "",
    text("content", 60_000, row.content) ?? "",
    typeof body?.category === "string" ? normalizeCategorySlug(body.category) : row.category,
    text("imageCredit", 160, row.image_credit),
    text("imageAlt", 300, row.image_alt),
    removeImage ? null : row.image_url,
    videoUrl, videoKind, row.id,
  ).run();
  const updated = await getSubmission(context.env, row.id);
  return json({ ok: true, submission: updated ? publicSubmission(updated) : null });
}

function validateSubmissionForReview(row: SubmissionRow) {
  const problems: string[] = [];
  if (row.title.trim().length < 15) problems.push("titre trop court (15 caractères minimum)");
  if (row.excerpt.trim().length < 60) problems.push("chapô trop court (60 caractères minimum)");
  if (row.content.trim().length < MIN_PUBLISHED_ARTICLE_CHARACTERS) problems.push(`texte trop court (${row.content.trim().length} / ${MIN_PUBLISHED_ARTICLE_CHARACTERS} caractères)`);
  if (!row.image_url) problems.push("photo principale manquante");
  if (row.image_url && !row.image_credit?.trim()) problems.push("crédit photo manquant");
  return problems;
}

async function submissionDelete(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  const writerId = context.url.searchParams.get("writerId");
  const row = await getSubmission(context.env, context.params.id);
  if (!row || (writerId && row.writer_id !== writerId)) return json({ ok: false, error: "Article introuvable." }, 404);
  if (row.status === "published") return json({ ok: false, error: "Un article publié ne peut pas être supprimé ici." }, 409);
  await context.env.DB.prepare("DELETE FROM writer_submissions WHERE id = ?").bind(row.id).run();
  return json({ ok: true });
}

async function submissionSubmit(context: RouteContext): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  const body = await readJson<{ writerId?: string }>(context.request).catch(() => null);
  const row = await getSubmission(context.env, context.params.id);
  if (!row || row.writer_id !== body?.writerId) return json({ ok: false, error: "Article introuvable." }, 404);
  if (!WRITER_EDITABLE_STATUSES.has(row.status)) return json({ ok: false, error: "Article déjà envoyé." }, 409);
  const problems = validateSubmissionForReview(row);
  if (problems.length) return json({ ok: false, error: `À compléter : ${problems.join(", ")}.`, problems }, 422);
  await context.env.DB.prepare("UPDATE writer_submissions SET status = 'submitted', submitted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(row.id).run();
  const updated = await getSubmission(context.env, row.id);
  return json({ ok: true, submission: updated ? publicSubmission(updated) : null });
}

async function submissionReview(context: RouteContext, action: "publish" | "request-changes" | "reject"): Promise<Response> {
  if (!requireAdmin(context.request, context.env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureWritersSchema(context.env);
  await ensureArticlesSchema(context.env);
  const body = await readJson<{ note?: string }>(context.request).catch(() => null);
  const row = await getSubmission(context.env, context.params.id);
  if (!row) return json({ ok: false, error: "Article introuvable." }, 404);
  const note = String(body?.note ?? "").trim().slice(0, 2000) || null;

  if (action !== "publish") {
    const status = action === "reject" ? "rejected" : "changes_requested";
    await context.env.DB.prepare("UPDATE writer_submissions SET status = ?, review_note = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(status, note, row.id).run();
    const updated = await getSubmission(context.env, row.id);
    return json({ ok: true, submission: updated ? publicSubmission(updated) : null });
  }

  const problems = validateSubmissionForReview(row);
  if (problems.length) return json({ ok: false, error: `Publication impossible : ${problems.join(", ")}.` }, 422);
  const existing = row.article_id ? await getArticleRowById(context.env, row.article_id) : null;
  let slug = existing?.slug ?? articleSlugify(row.title);
  if (!existing) {
    const taken = await context.env.DB.prepare("SELECT 1 FROM articles WHERE slug = ? UNION SELECT 1 FROM article_drafts WHERE slug = ?").bind(slug, slug).first();
    if (taken) slug = `${slug}-${row.id.slice(0, 6)}`;
  }
  const article = mapArticleInputToRow({
    title: row.title, slug, excerpt: row.excerpt, chapo: row.excerpt, content: row.content, category: row.category,
    status: "published", imageUrl: row.image_url, imageAlt: row.image_alt || row.title, imageCredit: row.image_credit,
    imageSource: "Rédaction", imageKind: "specific", sourceName: "Bobo News", sourceDisplay: row.writer_name ?? "Rédaction",
    isVideo: Boolean(row.video_url), score: 90,
  }, existing ?? undefined);
  await upsertArticleRow(context.env, article);
  await context.env.DB.prepare("UPDATE articles SET video_url = ?, author_name = ? WHERE id = ?").bind(row.video_url, row.writer_name, article.id).run();
  await context.env.DB.prepare("UPDATE writer_submissions SET status = 'published', review_note = ?, article_id = ?, article_slug = ?, published_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .bind(note, article.id, article.slug, row.id).run();
  await logAgent(context.env, "publication", "success", `Article de rédacteur publié : « ${row.title} »`, row.writer_name ? `Écrit par ${row.writer_name}` : null, `article:${article.slug}`);
  const updated = await getSubmission(context.env, row.id);
  return json({ ok: true, submission: updated ? publicSubmission(updated) : null, article: { id: article.id, slug: article.slug } });
}

async function verifyUploadToken(env: Env, token: string) {
  const [payload, signature] = token.split("~");
  const secret = env.ADMIN_SECRET?.trim();
  if (!payload || !signature || !secret) return null;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = base64Url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
  if (!constantTimeEqual(expected, signature)) return null;
  const [writerId, submissionId, kind, expires] = payload.split(".");
  if (!writerId || !submissionId || (kind !== "image" && kind !== "video") || Number(expires) < Date.now()) return null;
  return { writerId, submissionId, kind };
}

/** Envoi direct d'une photo ou d'une vidéo depuis le navigateur du rédacteur (jeton signé). */
async function writerUpload(context: RouteContext): Promise<Response> {
  await ensureWritersSchema(context.env);
  const grant = await verifyUploadToken(context.env, context.url.searchParams.get("token") ?? "");
  if (!grant) return json({ ok: false, error: "Autorisation d'envoi invalide ou expirée." }, 401);
  if (!context.env.MEDIA_BUCKET || !context.env.MEDIA_PUBLIC_URL) return json({ ok: false, error: "Stockage indisponible." }, 503);
  const row = await getSubmission(context.env, grant.submissionId);
  if (!row || row.writer_id !== grant.writerId || !WRITER_EDITABLE_STATUSES.has(row.status)) return json({ ok: false, error: "Article non modifiable." }, 409);
  const type = (context.request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const extension = grant.kind === "image" ? WRITER_IMAGE_TYPES[type] : WRITER_VIDEO_TYPES[type];
  if (!extension) return json({ ok: false, error: grant.kind === "image" ? "Format accepté : JPEG, PNG ou WebP." : "Format accepté : MP4, WebM ou MOV." }, 415);
  const size = Number(context.request.headers.get("content-length") ?? 0);
  const max = grant.kind === "image" ? WRITER_IMAGE_MAX_BYTES : WRITER_VIDEO_MAX_BYTES;
  if (size > max) return json({ ok: false, error: `Fichier trop lourd (${Math.round(max / 1024 / 1024)} Mo maximum).` }, 413);
  const bytes = await context.request.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > max) return json({ ok: false, error: `Fichier vide ou trop lourd (${Math.round(max / 1024 / 1024)} Mo maximum).` }, 413);
  const key = `writers/${row.id}/${grant.kind}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
  await context.env.MEDIA_BUCKET.put(key, bytes, { httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" } });
  const url = `${context.env.MEDIA_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
  if (grant.kind === "image") await context.env.DB.prepare("UPDATE writer_submissions SET image_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(url, row.id).run();
  else await context.env.DB.prepare("UPDATE writer_submissions SET video_url = ?, video_kind = 'file', updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(url, row.id).run();
  return json({ ok: true, url, kind: grant.kind });
}


// --- Supervision, entonnoir éditorial et conférence de rédaction ---

async function pipelineFunnelHandler({ request, env, url }: RouteContext): Promise<Response> {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureEditorialMediaSchema(env);
  await ensureEditorialGuardColumns(env);
  const hours = Number(url.searchParams.get("hours") ?? 24) || 24;
  const [funnel, agents] = await Promise.all([
    computeFunnel(env.DB, hours),
    env.DB.prepare("SELECT agent, MAX(created_at) AS last_at, SUM(CASE WHEN level = 'error' THEN 1 ELSE 0 END) AS errors FROM agent_logs WHERE created_at >= datetime('now', '-24 hours') GROUP BY agent")
      .all<{ agent: string; last_at: string; errors: number }>().catch(() => ({ results: [] as Array<{ agent: string; last_at: string; errors: number }> })),
  ]);
  // État technique (les agents tournent) distinct du succès métier (publications).
  return json({ ok: true, business: funnel, technical: agents.results ?? [] });
}

async function editorialConferenceHandler({ request, env }: RouteContext): Promise<Response> {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  const clusters = await env.DB.prepare(`SELECT c.id, COALESCE(c.main_title, MAX(r.title)) AS title, COALESCE(c.category, MAX(r.category), 'france') AS category,
      GROUP_CONCAT(DISTINCT r.url) AS urls, MAX(r.published_at) AS published_at
    FROM clusters c JOIN cluster_items ci ON ci.cluster_id = c.id JOIN raw_items r ON r.id = ci.raw_item_id
    WHERE r.published_at >= datetime('now', '-24 hours') GROUP BY c.id ORDER BY MAX(r.published_at) DESC LIMIT 300`)
    .all<{ id: number; title: string; category: string; urls: string | null; published_at: string }>().catch(() => ({ results: [] as any[] }));
  const published = await env.DB.prepare("SELECT title FROM article_drafts WHERE status = 'published' AND published_at >= datetime('now', '-72 hours') UNION ALL SELECT title FROM articles WHERE status = 'published' AND published_at >= datetime('now', '-72 hours')")
    .all<{ title: string }>().catch(() => ({ results: [] as Array<{ title: string }> }));
  const candidates: Candidate[] = (clusters.results ?? []).map((row: any) => ({
    id: row.id, title: decodeHtmlEntities(String(row.title ?? "")), category: String(row.category ?? "france").toLowerCase(), publishedAt: row.published_at,
    sourceDomains: String(row.urls ?? "").split(",").map((value: string) => { try { return new URL(value).hostname; } catch { return ""; } }).filter(Boolean),
  }));
  const plan = buildConference(candidates, (published.results ?? []).map((row) => row.title ?? ""), { date: getTodayParisDateStr() });
  return json({ ok: true, formats: FORMAT_LABELS, ...plan });
}

async function supervisorStatusHandler({ request, env }: RouteContext): Promise<Response> {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureSupervisorSchema(env.DB);
  const [health, incidents, log] = await Promise.all([
    supervisorHealth(env.DB),
    env.DB.prepare("SELECT * FROM supervisor_incidents ORDER BY status = 'open' DESC, last_seen DESC LIMIT 30").all(),
    env.DB.prepare("SELECT * FROM supervisor_incident_log ORDER BY id DESC LIMIT 50").all(),
  ]);
  return json({ ok: true, health, incidents: incidents.results ?? [], log: log.results ?? [], notificationsConfigured: Boolean(env.RESEND_API_KEY && env.ALERT_EMAIL_TO) });
}

async function supervisorRunHandler({ request, env }: RouteContext): Promise<Response> {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  return json({ ok: true, report: await runSupervisor(env, supervisorOptions(env)) });
}

async function approveSensitiveDraftHandler({ request, env, params }: RouteContext): Promise<Response> {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensureEditorialGuardColumns(env);
  const result = await env.DB.prepare("UPDATE article_drafts SET human_approved_at = CURRENT_TIMESTAMP, publication_blocked_reason = NULL WHERE id = ? AND status <> 'published'").bind(Number(params.id)).run();
  if (!(result.meta.changes ?? 0)) return json({ ok: false, error: "Brouillon introuvable ou déjà publié" }, 404);
  // Ne lève que le blocage « sujet sensible » : des faits non confirmés gardent leur propre validation.
  await logAgent(env, "publication", "info", `Sujet sensible validé par un humain (brouillon #${params.id})`);
  return json({ ok: true });
}

/** Public, sans détail sensible : à brancher sur un moniteur externe. */
async function publicSupervisorHealthHandler({ env }: RouteContext): Promise<Response> {
  const health = await supervisorHealth(env.DB);
  return json({ ok: health.healthy, heartbeatAgeMinutes: health.heartbeatAgeMinutes, openIncidents: health.openIncidents.map((row) => row.key) }, health.healthy ? 200 : 503);
}
