/**
 * Relecture éditoriale par un second LLM, avant toute publication automatique.
 *
 * Le relecteur reçoit l'article généré, les sources du cluster (avec leurs dates)
 * et la date du jour. Il vérifie la fidélité aux sources, la cohérence temporelle,
 * la catégorie et la cohérence titre/chapô/texte, puis rend un verdict JSON.
 */

export type ReviewSource = {
  title?: string;
  excerpt?: string;
  publishedAt?: string;
  sourceName?: string;
};

export type ReviewInput = {
  title: string;
  excerpt?: string;
  content: string;
  category: string;
  todayIso: string;
  sources: ReviewSource[];
};

export type ReviewIssue = {
  type: "temporal" | "factual" | "category" | "coherence" | "style" | "other";
  severity: "blocking" | "minor";
  detail: string;
};

export type ReviewResult = {
  approved: boolean;
  score: number;
  temporalOk: boolean;
  factualOk: boolean;
  categoryOk: boolean;
  issues: ReviewIssue[];
  summary: string;
};

export const REVIEW_MIN_SCORE = 60;
const MAX_ARTICLE_CHARS_FOR_REVIEW = 16_000;

export const REVIEW_SYSTEM_PROMPT = `Tu es le secrétaire de rédaction de Bobo News, chargé de relire un article rédigé par une IA AVANT publication.
Tu ne réécris pas l'article : tu le contrôles et tu rends un verdict.

Vérifie, dans cet ordre :
1. Cohérence temporelle (prioritaire) : compare l'article à la DATE DU JOUR et aux dates des sources.
   - Un événement passé ne doit pas être présenté comme à venir, et inversement.
   - Les mots relatifs (« hier », « demain », « cette semaine », « l'an prochain »…) doivent correspondre aux dates.
   - Aucune année, date ou durée ne doit contredire les sources ; aucune date inventée.
   - Signale tout anachronisme (fonction, saison, compétition, résultat) contredit par les sources.
2. Fidélité aux sources : aucun chiffre, score, citation, nom ou fait absent des sources ne doit être affirmé comme certain.
3. Catégorie : l'article correspond-il à la catégorie annoncée ?
4. Cohérence interne : le titre et le chapô reflètent le texte ; pas de contradiction ni de répétition massive.
5. Attribution : une information attribuee a un media, une institution ou une personne absente des sources fournies est "blocking" (type "other"). Une citation entre guillemets introuvable dans les sources est "blocking". Attribuer une information a l'une des sources fournies (« selon Ouest-France ») est attendu et correct. Les intertitres generiques (« Conclusion », « Contexte », « Les faits marquants ») ou les tournures automatiques (« En conclusion », « Il est important de noter ») sont des remarques "minor".

Sévérité : "blocking" pour une erreur qui tromperait le lecteur (date fausse, fait inventé, événement mal situé dans le temps) ; "minor" pour une maladresse.

Réponds UNIQUEMENT avec un JSON valide :
{"verdict":"approve"|"reject","score":0-100,"temporal_ok":true|false,"factual_ok":true|false,"category_ok":true|false,"issues":[{"type":"temporal"|"factual"|"category"|"coherence"|"style"|"other","severity":"blocking"|"minor","detail":"..."}],"summary":"une phrase"}`;

export function buildReviewPrompt(input: ReviewInput): string {
  const sources = input.sources
    .slice(0, 8)
    .map((source, index) => {
      const date = source.publishedAt ? `publiée le ${source.publishedAt}` : "date inconnue";
      const name = source.sourceName ? ` (${source.sourceName})` : "";
      return `${index + 1}. [${date}]${name} ${source.title ?? "Sans titre"}\n   ${source.excerpt ?? "Extrait non fourni"}`;
    })
    .join("\n");

  const content = input.content.length > MAX_ARTICLE_CHARS_FOR_REVIEW
    ? `${input.content.slice(0, MAX_ARTICLE_CHARS_FOR_REVIEW)}\n[… texte tronqué pour la relecture …]`
    : input.content;

  return `DATE DU JOUR : ${input.todayIso} (heure de Paris)
CATÉGORIE ANNONCÉE : ${input.category}

SOURCES DU SUJET :
${sources || "Aucune source fournie"}

ARTICLE À RELIRE
Titre : ${input.title}
Chapô : ${input.excerpt ?? ""}
Texte :
${content}`;
}

const ISSUE_TYPES = new Set<ReviewIssue["type"]>(["temporal", "factual", "category", "coherence", "style", "other"]);

/**
 * Transforme la réponse du relecteur en verdict. Renvoie null si la réponse est
 * inexploitable : l'appelant doit alors différer la publication, jamais l'autoriser.
 */
export function parseReviewResponse(text: string): ReviewResult | null {
  const json = extractJsonObject(text);
  if (!json) return null;

  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }

  const verdict = typeof raw.verdict === "string" ? raw.verdict.trim().toLowerCase() : "";
  if (verdict !== "approve" && verdict !== "reject") return null;

  const score = clampScore(raw.score);
  const issues = Array.isArray(raw.issues)
    ? raw.issues
        .map((issue): ReviewIssue | null => {
          if (!issue || typeof issue !== "object") return null;
          const record = issue as Record<string, unknown>;
          const detail = typeof record.detail === "string" ? record.detail.trim().slice(0, 300) : "";
          if (!detail) return null;
          const type = ISSUE_TYPES.has(record.type as ReviewIssue["type"]) ? (record.type as ReviewIssue["type"]) : "other";
          const severity = record.severity === "blocking" ? "blocking" : "minor";
          return { type, severity, detail };
        })
        .filter((issue): issue is ReviewIssue => issue !== null)
        .slice(0, 10)
    : [];

  const temporalOk = raw.temporal_ok !== false;
  const factualOk = raw.factual_ok !== false;
  const categoryOk = raw.category_ok !== false;
  const hasBlocking = issues.some((issue) => issue.severity === "blocking");

  // Règle stricte : le moindre signal négatif l'emporte sur un « approve » complaisant.
  const approved = verdict === "approve" && !hasBlocking && temporalOk && factualOk && score >= REVIEW_MIN_SCORE;

  return {
    approved,
    score,
    temporalOk,
    factualOk,
    categoryOk,
    issues,
    summary: typeof raw.summary === "string" ? raw.summary.trim().slice(0, 300) : "",
  };
}

export function formatReviewNotes(result: ReviewResult): string {
  const issues = result.issues.map((issue) => `[${issue.severity}/${issue.type}] ${issue.detail}`);
  return [result.summary, ...issues].filter(Boolean).join(" | ").slice(0, 1500);
}

function extractJsonObject(text: string): string | null {
  const cleaned = text.replace(/```(?:json)?/gi, "").replace(/```/g, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  return cleaned.slice(start, end + 1);
}

function clampScore(value: unknown): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(100, Math.round(number)));
}
