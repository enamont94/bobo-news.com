import type { D1Database } from "@cloudflare/workers-types";

/**
 * Entonnoir éditorial : RSS → sujets → brouillons → contrôles → relecture →
 * publication. Sépare le succès métier (articles publiés) de l'état technique
 * des agents, et donne la PREMIÈRE règle qui bloque chaque brouillon.
 *
 * Les règles ne sont pas redéfinies ici : l'ordre et les seuils reprennent
 * validateDraftForPublication / autoPublishConformantDrafts (index.ts).
 */

export const MIN_PUBLIC_CHARACTERS = 5000;
export const SOURCE_FRESHNESS_HOURS = 48;

export type BlockerCode =
  | "STALE_SOURCES"
  | "CONTENT_TOO_SHORT"
  | "INVALID_CATEGORY"
  | "MISSING_IMAGE"
  | "PHOTO_RIGHTS_OR_HD_UNVERIFIED"
  | "SENSITIVE_REQUIRES_HUMAN"
  | "DUPLICATE_RECENT"
  | "REVIEW_REJECTED"
  | "AWAITING_REVIEW";

export const BLOCKER_LABELS: Record<BlockerCode, string> = {
  STALE_SOURCES: "Sources de plus de 48 h : le brouillon n'est plus examiné",
  CONTENT_TOO_SHORT: "Texte sous 5 000 caractères",
  INVALID_CATEGORY: "Rubrique absente ou invalide",
  MISSING_IMAGE: "Aucune image",
  PHOTO_RIGHTS_OR_HD_UNVERIFIED: "Image sans droits vérifiés ou hors HD",
  SENSITIVE_REQUIRES_HUMAN: "Sujet sensible : validation humaine requise",
  DUPLICATE_RECENT: "Doublon d'un article publié récemment",
  REVIEW_REJECTED: "Refusé par la relecture",
  AWAITING_REVIEW: "Conforme, en attente de relecture",
};

export type DraftFacts = {
  status: string;
  contentLength: number;
  category: string | null;
  hasImageUrl: boolean;
  photoVerified: boolean;
  freshSources: boolean;
  sensitive?: boolean;
  humanApproved?: boolean;
  duplicateOfRecent?: boolean;
};

const CATEGORIES = new Set(["économie","economie","france", "international", "tech", "sport", "politique", "science", "culture"]);

/** Première règle qui empêche la publication, dans l'ordre réel du pipeline. */
export function firstBlocker(draft: DraftFacts): BlockerCode | null {
  if (draft.status === "published") return null;
  if (draft.status === "review_rejected") return "REVIEW_REJECTED";
  if (!draft.freshSources) return "STALE_SOURCES";
  if (draft.contentLength < MIN_PUBLIC_CHARACTERS) return "CONTENT_TOO_SHORT";
  if (!draft.category || !CATEGORIES.has(draft.category.toLowerCase())) return "INVALID_CATEGORY";
  if (!draft.hasImageUrl) return "MISSING_IMAGE";
  if (!draft.photoVerified) return "PHOTO_RIGHTS_OR_HD_UNVERIFIED";
  if (draft.sensitive && !draft.humanApproved) return "SENSITIVE_REQUIRES_HUMAN";
  if (draft.duplicateOfRecent) return "DUPLICATE_RECENT";
  return "AWAITING_REVIEW";
}

export type Funnel = {
  windowHours: number;
  rawItems: number;
  clusters: number;
  drafts: number;
  published: number;
  rejected: number;
  blocked: number;
  conversion: { draftsPerRawItem: number; publishedPerDraft: number };
  blockers: Array<{ code: BlockerCode; label: string; count: number }>;
  /** Erreur de lecture : un entonnoir vide ne doit jamais masquer un incident. */
  queryError?: string;
};

export function rate(numerator: number, denominator: number) {
  return denominator > 0 ? Math.round((numerator / denominator) * 1000) / 10 : 0;
}

/** Agrège les faits des brouillons en entonnoir chiffré (fonction pure). */
export function summarizeFunnel(input: { windowHours: number; rawItems: number; clusters: number; drafts: DraftFacts[] }): Funnel {
  const counts = new Map<BlockerCode, number>();
  let published = 0;
  for (const draft of input.drafts) {
    const blocker = firstBlocker(draft);
    if (!blocker) { published++; continue; }
    counts.set(blocker, (counts.get(blocker) ?? 0) + 1);
  }
  const rejected = counts.get("REVIEW_REJECTED") ?? 0;
  const blocked = input.drafts.length - published - rejected - (counts.get("AWAITING_REVIEW") ?? 0);
  return {
    windowHours: input.windowHours,
    rawItems: input.rawItems,
    clusters: input.clusters,
    drafts: input.drafts.length,
    published,
    rejected,
    blocked,
    conversion: { draftsPerRawItem: rate(input.drafts.length, input.rawItems), publishedPerDraft: rate(published, input.drafts.length) },
    blockers: [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([code, count]) => ({ code, label: BLOCKER_LABELS[code], count })),
  };
}

/** Lit la base et calcule l'entonnoir des dernières `windowHours` heures. */
export async function computeFunnel(db: D1Database, windowHours = 24): Promise<Funnel> {
  const since = `-${Math.max(1, Math.min(windowHours, 168))} hours`;
  const errors: string[] = [];
  const safe = async <T>(promise: Promise<T>, fallback: T) => { try { return await promise; } catch (error) { errors.push(error instanceof Error ? error.message : String(error)); return fallback; } };
  // Colonnes ajoutées plus tard : absentes sur une base ancienne, on les remplace.
  const columns = new Set(((await safe(db.prepare("SELECT name FROM pragma_table_info('article_drafts')").all<{ name: string }>(), null))?.results ?? []).map((row) => row.name));
  const sensitiveSql = columns.has("sensitive_topic") ? "COALESCE(d.sensitive_topic, 0)" : "0";
  const approvedSql = columns.has("human_approved_at") ? "d.human_approved_at" : "NULL";
  const strategySql = columns.has("image_strategy") ? "d.image_strategy = 'v4'" : "0";
  const [raw, clusters, rows] = await Promise.all([
    safe(db.prepare("SELECT COUNT(*) AS n FROM raw_items WHERE created_at >= datetime('now', ?)").bind(since).first<{ n: number }>(), null),
    safe(db.prepare("SELECT COUNT(*) AS n FROM clusters WHERE created_at >= datetime('now', ?)").bind(since).first<{ n: number }>(), null),
    safe(db.prepare(`SELECT d.status, LENGTH(TRIM(COALESCE(d.content, ''))) AS len, d.category, d.image_url,
        ${sensitiveSql} AS sensitive, ${approvedSql} AS human_approved_at,
        EXISTS (SELECT 1 FROM media_assets m WHERE m.id = d.featured_image_media_id AND ${strategySql}
          AND m.rights_status = 'authorized' AND m.validation_status = 'validated' AND m.status = 'active'
          AND m.width >= 1200 AND m.height >= 675 AND TRIM(COALESCE(m.copyright_notice, '')) <> ''
          AND (d.image_url = m.public_url_article OR EXISTS (SELECT 1 FROM photo_branding b WHERE b.article_id = d.id AND b.branded_url = d.image_url AND b.state = 'done'))) AS photo_ok,
        EXISTS (SELECT 1 FROM cluster_items ci JOIN raw_items r ON r.id = ci.raw_item_id
          WHERE ci.cluster_id = d.cluster_id AND datetime(r.published_at) BETWEEN datetime('now','-24 hours') AND datetime('now')) AS fresh
      FROM article_drafts d WHERE d.created_at >= datetime('now', ?)`).bind(since).all<Record<string, unknown>>(), { results: [] as Array<Record<string, unknown>> } as any),
  ]);
  const drafts: DraftFacts[] = ((rows as any)?.results ?? []).map((row: Record<string, unknown>) => ({
    status: String(row.status ?? "draft"),
    contentLength: Number(row.len ?? 0),
    category: (row.category as string | null) ?? null,
    hasImageUrl: Boolean(String(row.image_url ?? "").trim()),
    photoVerified: Boolean(Number(row.photo_ok ?? 0)),
    freshSources: Boolean(Number(row.fresh ?? 0)),
    sensitive: Boolean(Number(row.sensitive ?? 0)),
    humanApproved: Boolean(row.human_approved_at),
  }));
  const funnel = summarizeFunnel({ windowHours, rawItems: Number(raw?.n ?? 0), clusters: Number(clusters?.n ?? 0), drafts });
  return errors.length ? { ...funnel, queryError: errors.join(" | ").slice(0, 300) } : funnel;
}
