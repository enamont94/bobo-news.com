/**
 * Pilotage éditorial : couverture équilibrée des catégories.
 *
 * Compare la production du jour aux objectifs et signale les catégories en retard,
 * sous-représentées, surreprésentées ou sans actualité disponible, ainsi que les sujets
 * redondants. Ne commande JAMAIS un article pour remplir un quota : une catégorie en retard
 * n'est prioritaire que si des sujets frais et pertinents existent (`candidates > 0`).
 */
import { CATEGORY_REGISTRY, normalizeText, type CategoryId } from "./registry";

export interface CoverageInput {
  /** Publications du jour par catégorie. */
  published: Partial<Record<CategoryId, number>>;
  /** Sujets candidats frais (clusters/brouillons) disponibles par catégorie. */
  candidates: Partial<Record<CategoryId, number>>;
  /** Objectifs quotidiens (réglages d'administration), sinon ceux du registre. */
  targets?: Partial<Record<CategoryId, number>>;
  active?: Partial<Record<CategoryId, boolean>>;
  /** Heure locale (0-23) : sert à savoir si une catégorie est « en retard » sur son rythme. */
  hour: number;
  /** Titres publiés aujourd'hui (détection des sujets redondants). */
  titles?: Array<{ category: CategoryId; title: string }>;
}

export type CoverageStatus = "ok" | "late" | "under" | "over" | "no_news" | "inactive";

export interface CoverageRow {
  category: CategoryId;
  published: number;
  target: number;
  expectedNow: number;
  candidates: number;
  status: CoverageStatus;
  /** Plus élevé = à traiter en premier (0 si rien à faire ou pas d'actualité). */
  priority: number;
}

export interface CoverageReport {
  rows: CoverageRow[];
  /** Catégories à traiter en priorité, uniquement si de vraies actualités existent. */
  priorities: CategoryId[];
  redundant: Array<{ category: CategoryId; titles: string[] }>;
}

const WINDOW_START = 6;
const WINDOW_END = 22;

export function coverageReport(input: CoverageInput): CoverageReport {
  const progress = Math.max(0, Math.min(1, (input.hour - WINDOW_START) / (WINDOW_END - WINDOW_START)));
  const rows: CoverageRow[] = CATEGORY_REGISTRY.map((c) => {
    const target = input.targets?.[c.id] ?? c.dailyTarget;
    const published = input.published[c.id] ?? 0;
    const candidates = input.candidates[c.id] ?? 0;
    const expectedNow = Math.floor(target * progress);
    const active = input.active?.[c.id] ?? c.active;
    let status: CoverageStatus = "ok";
    if (!active) status = "inactive";
    else if (target > 0 && published > target * 1.5 + 1) status = "over";
    else if (published < expectedNow && candidates === 0) status = "no_news";
    else if (published < expectedNow) status = published === 0 ? "late" : "under";
    const gap = Math.max(0, expectedNow - published);
    const priority = status === "late" || status === "under" ? Math.round((gap / Math.max(1, target)) * 100 + Math.min(candidates, 5)) : 0;
    return { category: c.id, published, target, expectedNow, candidates, status, priority };
  });
  const priorities = rows.filter((r) => r.priority > 0).sort((a, b) => b.priority - a.priority).map((r) => r.category);
  return { rows, priorities, redundant: redundantTopics(input.titles ?? []) };
}

const STOP = new Set("le la les un une des de du d l a au aux et ou en sur pour par avec dans est sont qui que ce cette ces son sa ses leur apres avant plus moins pas ne se il elle ils elles on".split(" "));
function words(t: string): Set<string> {
  return new Set(normalizeText(t).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)));
}

/** Titres d'une même catégorie partageant l'essentiel de leurs mots (Jaccard ≥ 0,5). */
export function redundantTopics(titles: Array<{ category: CategoryId; title: string }>): Array<{ category: CategoryId; titles: string[] }> {
  const out: Array<{ category: CategoryId; titles: string[] }> = [];
  const seen = new Set<number>();
  for (let i = 0; i < titles.length; i++) {
    if (seen.has(i)) continue;
    const a = words(titles[i].title);
    const group = [titles[i].title];
    for (let j = i + 1; j < titles.length; j++) {
      if (seen.has(j) || titles[j].category !== titles[i].category) continue;
      const b = words(titles[j].title);
      const inter = [...a].filter((w) => b.has(w)).length;
      const union = new Set([...a, ...b]).size;
      if (union && inter / union >= 0.5) {
        group.push(titles[j].title);
        seen.add(j);
      }
    }
    if (group.length > 1) out.push({ category: titles[i].category, titles: group });
  }
  return out;
}
