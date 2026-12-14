/**
 * Classification centralisée : catégorie principale (une seule), sous-catégories, tags,
 * entités, pays, niveau de confiance et justification.
 *
 * Déterministe (règles du registre, pondérées titre > chapô > texte) : explicable et gratuit.
 * Une catégorie éditoriale n'est pas une localisation : un pays étranger oriente vers
 * « International » seulement à défaut d'un thème plus fort (un match du PSG à Madrid reste
 * du Sport) ; « France » n'est retenu que pour l'actualité générale sans thème dominant.
 * Sous le seuil de confiance, `review` signale qu'une validation humaine est requise.
 */
import { CATEGORY_REGISTRY, getCategory, normalizeText, resolveCategory, type CategoryDefinition, type CategoryId } from "./registry";

export interface ClassificationInput {
  title: string;
  excerpt?: string | null;
  content?: string | null;
  /** Catégorie proposée par un agent ou héritée (prise en compte, jamais imposée). */
  hint?: string | null;
  /** Réglages d'administration (règles supplémentaires, catégories désactivées). */
  overrides?: Partial<Record<CategoryId, { active?: boolean; extraKeywords?: string[] }>>;
}

export interface Classification {
  category: CategoryId;
  subcategories: string[];
  tags: string[];
  /** Classifications secondaires (sous-catégories d'autres catégories : « Retraites », « Climat »…). */
  topics: string[];
  entities: string[];
  countries: string[];
  /** 0 à 1. */
  confidence: number;
  review: boolean;
  reason: string;
  scores: Partial<Record<CategoryId, number>>;
  /** Signal porté par le titre et le chapô seuls (le plus fiable). */
  headScores: Partial<Record<CategoryId, number>>;
}

export const CONFIDENCE_THRESHOLD = 0.45;

/** Pays (noms français normalisés → libellé) : métadonnées, jamais une catégorie. */
const COUNTRIES: Record<string, string> = Object.fromEntries(
  ["Afghanistan", "Afrique du Sud", "Algérie", "Allemagne", "Arabie saoudite", "Argentine", "Arménie", "Australie", "Autriche", "Azerbaïdjan", "Belgique", "Biélorussie", "Bolivie", "Brésil", "Bulgarie", "Burkina Faso", "Cameroun", "Canada", "Chili", "Chine", "Colombie", "Congo", "Corée du Nord", "Corée du Sud", "Côte d'Ivoire", "Croatie", "Cuba", "Danemark", "Égypte", "Émirats arabes unis", "Équateur", "Espagne", "États-Unis", "Éthiopie", "Finlande", "France", "Gabon", "Géorgie", "Grèce", "Guinée", "Haïti", "Hongrie", "Inde", "Indonésie", "Irak", "Iran", "Irlande", "Islande", "Israël", "Italie", "Japon", "Jordanie", "Kenya", "Liban", "Libye", "Luxembourg", "Madagascar", "Mali", "Maroc", "Mexique", "Moldavie", "Monaco", "Mozambique", "Niger", "Nigeria", "Norvège", "Nouvelle-Zélande", "Pakistan", "Palestine", "Pays-Bas", "Pérou", "Philippines", "Pologne", "Portugal", "Qatar", "Roumanie", "Royaume-Uni", "Russie", "Rwanda", "Sénégal", "Serbie", "Singapour", "Soudan", "Suède", "Suisse", "Syrie", "Taïwan", "Tchad", "Thaïlande", "Tunisie", "Turquie", "Ukraine", "Venezuela", "Vietnam", "Yémen", "Gambie", "Centrafrique", "Ghana", "Bénin", "Togo", "Ouganda", "Tanzanie", "Zimbabwe", "Somalie", "Mauritanie", "Burundi", "Angola", "Zambie", "Namibie", "Botswana", "Népal", "Bangladesh", "Sri Lanka", "Birmanie", "Cambodge", "Malaisie", "Mongolie", "Kazakhstan", "Ouzbékistan", "Kosovo", "Bosnie", "Albanie", "Slovaquie", "Slovénie", "Tchéquie", "Estonie", "Lettonie", "Lituanie", "Chypre", "Malte", "Koweït", "Bahreïn", "Oman", "Panama", "Costa Rica", "Guatemala", "Honduras", "Nicaragua", "Paraguay", "Uruguay", "Jamaïque", "Groenland", "Nigéria"].map((n) => [normalizeText(n), n]),
);
/** Formes courantes (adjectifs, capitales) → pays. */
const COUNTRY_FORMS: Record<string, string> = {
  americain: "États-Unis", americaine: "États-Unis", washington: "États-Unis", "maison blanche": "États-Unis", russe: "Russie", moscou: "Russie", kremlin: "Russie", ukrainien: "Ukraine", ukrainienne: "Ukraine", kiev: "Ukraine", chinois: "Chine", chinoise: "Chine", pekin: "Chine", damas: "Syrie", beyrouth: "Liban", teheran: "Iran", bangui: "Centrafrique", kinshasa: "Congo", "new york": "États-Unis", "los angeles": "États-Unis", bruxelles: "Belgique", geneve: "Suisse", israelien: "Israël", israelienne: "Israël", gaza: "Palestine", japonais: "Japon", tokyo: "Japon", allemand: "Allemagne", berlin: "Allemagne", britannique: "Royaume-Uni", londres: "Royaume-Uni", espagnol: "Espagne", madrid: "Espagne", italien: "Italie", rome: "Italie", iranien: "Iran", indien: "Inde", bresilien: "Brésil", australien: "Australie", sydney: "Australie", mexicain: "Mexique", mexicains: "Mexique", senegalais: "Sénégal", marocain: "Maroc", algerien: "Algérie", turc: "Turquie", syrien: "Syrie", libanais: "Liban", canadien: "Canada", "ouest-africains": "Afrique de l'Ouest", abuja: "Nigeria",
};

const re = (kw: string) => new RegExp(`(^|[^a-z0-9])${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "g");
const cache = new Map<string, RegExp>();
function count(text: string, kw: string): number {
  let r = cache.get(kw);
  if (!r) cache.set(kw, (r = re(kw)));
  r.lastIndex = 0;
  return text.match(r)?.length ?? 0;
}

/** Noms propres (entités) : suites de mots à majuscule, hors début de phrase banal. */
export function extractEntities(text: string): string[] {
  const out = new Map<string, number>();
  const stop = /^(Le|La|Les|L|Un|Une|Des|Du|De|Ce|Cet|Cette|Ces|Il|Elle|Ils|Elles|En|Au|Aux|Pour|Par|Avec|Dans|Sur|Selon|Depuis|Alors|Mais|Et|Ou|Si|Quand|Après|Avant|On|Son|Sa|Ses|Leur|Leurs|Cela|Ceci|Lors|Face|Plus|Moins|Pas|Tous|Toutes|Une|Chaque|Certains|Certaines)$/;
  for (const m of text.matchAll(/\b[A-ZÀ-Ý][\p{L}'’-]+(?:\s+[A-ZÀ-Ý0-9][\p{L}0-9'’-]*){0,3}/gu)) {
    const words = m[0].split(/\s+/);
    const before = text.slice(0, m.index).trimEnd();
    const sentenceStart = before === "" || /[.!?:«"]$/.test(before);
    if (sentenceStart && words.length === 1 && !/^[A-Z0-9]{2,}$/.test(words[0])) continue;
    while (words.length && stop.test(words[0].replace(/['’].*$/, ""))) words.shift();
    const name = words.join(" ");
    if (name.length >= 3) out.set(name, (out.get(name) ?? 0) + 1);
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n).slice(0, 12);
}

export function detectCountries(norm: string): string[] {
  const found = new Map<string, number>();
  for (const [k, v] of Object.entries(COUNTRIES)) {
    const n = count(norm, k);
    if (n) found.set(v, (found.get(v) ?? 0) + n);
  }
  for (const [k, v] of Object.entries(COUNTRY_FORMS)) {
    const n = count(norm, k);
    if (n) found.set(v, (found.get(v) ?? 0) + n);
  }
  return [...found.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
}

export function classifyArticle(input: ClassificationInput): Classification {
  const title = normalizeText(input.title ?? "");
  const excerpt = normalizeText(input.excerpt ?? "");
  const body = normalizeText((input.content ?? "").slice(0, 6000));
  const scores: Partial<Record<CategoryId, number>> = {};
  const hits: Partial<Record<CategoryId, string[]>> = {};
  const headScores: Partial<Record<CategoryId, number>> = {};
  const subs: Array<{ cat: CategoryId; id: string; score: number }> = [];
  const active = (c: CategoryDefinition) => input.overrides?.[c.id]?.active ?? c.active;

  for (const c of CATEGORY_REGISTRY) {
    if (!active(c)) continue;
    let s = 0;
    let h = 0;
    const matched: string[] = [];
    const kws = [...c.keywords, ...(input.overrides?.[c.id]?.extraKeywords ?? []).map(normalizeText)];
    for (const kw of kws) {
      const hw = count(title, kw) * 3 + count(excerpt, kw) * 2;
      const w = hw + Math.min(count(body, kw), 3);
      h += hw;
      if (w) {
        s += w;
        matched.push(kw);
      }
    }
    for (const sc of c.subcategories) {
      let ss = 0;
      for (const kw of sc.keywords) {
        const hw = count(title, kw) * 3 + count(excerpt, kw) * 2;
        h += hw * 1.2;
        ss += hw + Math.min(count(body, kw), 3);
      }
      if (ss) {
        subs.push({ cat: c.id, id: sc.id, score: ss });
        s += ss * 1.2;
        matched.push(sc.label.toLowerCase());
      }
    }
    if (h) headScores[c.id] = Math.round(h * 10) / 10;
    if (s) {
      scores[c.id] = Math.round(s * 10) / 10;
      hits[c.id] = matched;
    }
  }

  // Localisation : un pays étranger cité dans le titre ou le chapô oriente vers International.
  const countries = detectCountries(`${title} ${excerpt} ${body.slice(0, 1500)}`);
  const foreignHead = detectCountries(`${title} ${excerpt}`).filter((c) => c !== "France");
  if (foreignHead.length) {
    scores.international = (scores.international ?? 0) + 2.5 * Math.min(foreignHead.length, 2);
    headScores.international = (headScores.international ?? 0) + 2.5 * Math.min(foreignHead.length, 2);
  }

  // Indication de l'agent / catégorie héritée : léger bonus (départage), jamais décisive seule.
  const hinted = resolveCategory(input.hint ?? null);
  if (hinted && getCategory(hinted) && (input.overrides?.[hinted]?.active ?? true)) scores[hinted] = (scores[hinted] ?? 0) + 1.5;

  // « France » = actualité générale : écartée dès qu'un thème précis domine nettement.
  const ranked = (Object.entries(scores) as Array<[CategoryId, number]>).sort((a, b) => b[1] - a[1]);
  let [best, second] = ranked;
  if (best?.[0] === "france" && second && second[1] >= best[1] * 0.6) [best, second] = [second, best];

  // La vie politique d'un pays étranger relève de l'International (la Politique couvre la France).
  const frenchHead = /(^|[^a-z])(france|francais|francaise|macron|elysee|matignon|assemblee nationale|senat francais)([^a-z]|$)/.test(`${title} ${excerpt}`);
  if (best?.[0] === "politique" && foreignHead.length && !frenchHead) {
    const intl = ranked.find((r) => r[0] === "international");
    second = best;
    best = ["international", Math.max(best[1], intl?.[1] ?? 0)];
  }
  const category: CategoryId = best?.[0] ?? hinted ?? (foreignHead.length ? "international" : "france");
  const top = best?.[1] ?? 0;
  const runner = second?.[1] ?? 0;
  // Confiance : marge sur la deuxième catégorie et force absolue du signal.
  const confidence = top <= 0 ? 0.1 : Math.round(Math.min(1, ((top - runner) / top) * 0.7 + Math.min(top, 12) / 12 * 0.3) * 100) / 100;
  const subcategories = subs.filter((s) => s.cat === category).sort((a, b) => b.score - a.score).slice(0, 2).map((s) => s.id);
  const topics = subs.filter((s) => s.cat !== category).sort((a, b) => b.score - a.score).map((s) => getCategory(s.cat)!.subcategories.find((x) => x.id === s.id)!.label).slice(0, 3);
  const tags = [...new Set([...(hits[category] ?? []), ...topics.map((t) => normalizeText(t)), ...foreignHead.map((c) => normalizeText(c))])].slice(0, 10);
  const reason = top
    ? `${getCategory(category)!.label} (${top} pts : ${(hits[category] ?? []).slice(0, 5).join(", ") || "localisation"})${second ? ` devant ${getCategory(second[0])!.label} (${second[1]} pts)` : ""}${foreignHead.length ? ` · pays : ${foreignHead.slice(0, 3).join(", ")}` : ""}`
    : `Aucun signal thématique : ${hinted ? `catégorie proposée « ${getCategory(hinted)!.label} » conservée` : "actualité générale"}`;
  return {
    category,
    subcategories,
    tags,
    topics,
    entities: extractEntities(`${input.title}. ${input.excerpt ?? ""}`),
    countries,
    confidence,
    review: confidence < CONFIDENCE_THRESHOLD,
    reason,
    scores,
    headScores,
  };
}
