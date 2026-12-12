/**
 * Évaluation réelle du moteur photo v5 sur les derniers articles publiés.
 * Usage : npx tsx scripts/photo-eval.ts [--limit=80] [--out=../../docs/photo-eval]
 * Lit la liste publique des articles (une requête), interroge Wikipédia,
 * Wikidata et Wikimedia Commons, puis écrit results.json et une vignette de
 * la photo retenue par article (aucune écriture en production).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defaultFetcher, findScoredPhotos } from "../src/media/photo-engine";

const args = Object.fromEntries(process.argv.slice(2).map((arg) => arg.replace(/^--/, "").split("=")));
const limit = Number(args.limit ?? 80);
const out = args.out ?? "../../docs/photo-eval";
const api = args.api ?? "https://bobonews-automation.nessimrami123.workers.dev/articles";
mkdirSync(join(out, "thumbs"), { recursive: true });

const articles = await (await fetch(`${api}?limit=${limit}`)).json() as Array<Record<string, any>>;
const results: unknown[] = [];
let found = 0;
for (const [index, article] of articles.entries()) {
  const started = Date.now();
  const budget = { left: 14 };
  let result: Awaited<ReturnType<typeof findScoredPhotos>> | null = null;
  let error = "";
  try {
    result = await findScoredPhotos({ id: article.id, title: article.title, excerpt: article.excerpt, content: article.content, tags: article.tags, category: article.category, publishedAt: article.published_at }, defaultFetcher(budget));
  } catch (caught) { error = String(caught); }
  const best = result?.ranked[0];
  if (best) {
    found++;
    const thumb = best.candidate.imageUrl.replace(/\/\d+px-/, "/640px-");
    try {
      const response = await fetch(thumb, { headers: { "user-agent": "BoboNewsPhotoEngine/5.0 (https://bobo-news.com)" } });
      if (response.ok) writeFileSync(join(out, "thumbs", `${article.id}.jpg`), Buffer.from(await response.arrayBuffer()));
    } catch { /* vignette facultative */ }
  }
  results.push({
    id: article.id, title: article.title, category: article.category, publishedAt: article.published_at,
    before: { kind: article.image_kind, url: article.image_url, credit: article.image_credit },
    analysis: result?.analysis, entities: result?.entities, queries: result?.queries.map((query) => `${query.tier}: ${query.query}`),
    after: best ? { score: best.score, file: best.candidate.title, image: best.candidate.imageUrl, page: best.candidate.sourcePageUrl, credit: best.candidate.credit, license: best.candidate.license, licenseUrl: best.candidate.licenseUrl, takenAt: best.candidate.takenAt, query: best.candidate.query, width: best.candidate.width, height: best.candidate.height } : null,
    alternatives: result?.ranked.slice(1, 4).map((item) => ({ total: item.score.total, file: item.candidate.title, page: item.candidate.sourcePageUrl })),
    rejected: result?.rejectedCount, trace: result?.trace, error, requests: 14 - budget.left, ms: Date.now() - started,
  });
  console.log(`${index + 1}/${articles.length} ${article.id} ${best ? `✔ ${best.score.total}` : "IMAGE_PENDING"} ${article.title.slice(0, 70)}${error ? ` [${error.slice(0, 60)}]` : ""}`);
  await new Promise((resolve) => setTimeout(resolve, 800));
}
writeFileSync(join(out, "results.json"), JSON.stringify({ generatedAt: new Date().toISOString(), total: articles.length, found, results }, null, 1));
console.log(`Photos ≥ 75/100 : ${found}/${articles.length}`);
