/**
 * Migration des catégories vers le registre officiel (@bobo/categories).
 *
 *   1. Export (lecture seule) :
 *      npx wrangler d1 execute bobonews-db --remote --json --command \
 *        "SELECT id, category, status, slug, title, excerpt, substr(content,1,1500) content FROM article_drafts ORDER BY id LIMIT 800 OFFSET 0"
 *      (par pages de 800, une ligne JSON par article dans drafts.jsonl)
 *   2. Simulation + SQL :  npx tsx scripts/migrate-categories.ts drafts.jsonl out/
 *      → out/report.json (AVANT/APRÈS, flux, échantillons) et out/0019.sql
 *   3. Application :       npx wrangler d1 execute bobonews-db --remote --file out/0019.sql
 *
 * Idempotent : chaque article n'est modifié que si `category_legacy` est encore vide ; la valeur
 * d'origine y est sauvegardée (rollback : docs/CATEGORIES.md).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CATEGORY_IDS, CATEGORY_REGISTRY, migrateCategory, resolveCategory } from "../packages/categories/src/index";

const [input, outDir] = process.argv.slice(2);
if (!input || !outDir) throw new Error("usage: migrate-categories.ts drafts.jsonl outDir");
mkdirSync(outDir, { recursive: true });

const rows = readFileSync(input, "utf8").trim().split("\n").map((l) => JSON.parse(l) as { id: number; category: string | null; status: string; title: string; excerpt?: string; content?: string });
const q = (v: string | number | null) => (v === null ? "NULL" : typeof v === "number" ? String(v) : `'${v.replace(/'/g, "''")}'`);

const before: Record<string, number> = {};
const after: Record<string, number> = {};
const afterPublished: Record<string, number> = {};
const actions: Record<string, number> = {};
const flows: Record<string, number> = {};
const samples: Record<string, string[]> = {};
const sql: string[] = [
  "-- Généré par scripts/migrate-categories.ts — migration des catégories vers le registre officiel.",
  "-- Idempotent (garde category_legacy IS NULL) ; rollback : UPDATE ... SET category = category_legacy.",
];

for (const r of rows) {
  const d = migrateCategory({ id: String(r.id), legacy: r.category, title: r.title ?? "", excerpt: r.excerpt, content: r.content });
  before[String(r.category)] = (before[String(r.category)] ?? 0) + 1;
  after[d.category] = (after[d.category] ?? 0) + 1;
  if (r.status === "published") afterPublished[d.category] = (afterPublished[d.category] ?? 0) + 1;
  actions[d.action] = (actions[d.action] ?? 0) + 1;
  if (d.action === "reclassify" || d.action === "assign") {
    const k = `${r.category} → ${d.category}`;
    flows[k] = (flows[k] ?? 0) + 1;
    (samples[k] ??= []).length < 3 && samples[k].push(r.title);
  }
  sql.push(
    `UPDATE article_drafts SET category_legacy = category, category = ${q(d.category)}, subcategory = ${q(d.subcategory)}, category_confidence = ${d.confidence}, category_review = ${d.review ? 1 : 0}, category_reason = ${q(d.reason.slice(0, 300))} WHERE id = ${r.id} AND category_legacy IS NULL;`,
  );
}

// Lignes créées après l'export, table `articles`, sujets récents et sources : conversion simple
// libellé/ancien slug → identifiant officiel (sans reclassement).
const legacyValues = new Map<string, string>();
for (const c of CATEGORY_REGISTRY) for (const v of [c.label, c.id, c.label.toLowerCase(), ...c.aliases]) legacyValues.set(v, c.id);
for (const v of ["Tech", "tech", "Économie", "économie", "ECONOMIE", "Economie"]) legacyValues.set(v, resolveCategory(v)!);
const byTarget = new Map<string, string[]>();
for (const [v, id] of legacyValues) if (v !== id) (byTarget.get(id) ?? byTarget.set(id, []).get(id)!).push(v);
for (const [id, values] of byTarget) {
  const list = [...new Set(values)].map(q).join(", ");
  sql.push(`UPDATE article_drafts SET category_legacy = category, category = ${q(id)}, category_confidence = 0.6, category_reason = 'Conversion du libellé hérité' WHERE category_legacy IS NULL AND category IN (${list});`);
  sql.push(`UPDATE articles SET category_legacy = category, category = ${q(id)} WHERE category_legacy IS NULL AND category IN (${list});`);
  sql.push(`UPDATE clusters SET category = ${q(id)} WHERE created_at >= datetime('now', '-3 days') AND category IN (${list});`);
  sql.push(`UPDATE raw_items SET category = ${q(id)} WHERE created_at >= datetime('now', '-3 days') AND category IN (${list});`);
  sql.push(`UPDATE sources SET category = ${q(id)} WHERE category IN (${list});`);
}
sql.push(`UPDATE articles SET category_id = category WHERE category IN (${CATEGORY_IDS.map(q).join(", ")}) AND (category_id IS NULL OR category_id <> category);`);
// Aucune catégorie hors registre dans la table des réglages (ex. l'ancienne ligne « tech »).
sql.push(`DELETE FROM categories WHERE id NOT IN (${CATEGORY_IDS.map(q).join(", ")});`);

writeFileSync(join(outDir, "0019.sql"), sql.join("\n") + "\n");
const report = {
  total: rows.length,
  actions,
  before,
  after,
  afterPublished,
  invalidAfter: Object.keys(after).filter((k) => !CATEGORY_IDS.includes(k as never)),
  flows: Object.entries(flows).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ flow: k, n, samples: samples[k] })),
};
writeFileSync(join(outDir, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ total: report.total, actions, after, invalidAfter: report.invalidAfter }, null, 1));
