// Test de visiteurs simultanés contre le Worker LOCAL (wrangler dev) : jamais la production.
// Usage : node visitors.mjs <base> <concurrence> <requêtes_par_visiteur> <slugs.json>
// Chaque visiteur enchaîne un parcours réaliste : accueil, rubrique, article, recherche.
import { readFileSync } from "node:fs";
const [base, concurrency, perVisitor, slugsFile] = process.argv.slice(2);
const slugs = JSON.parse(readFileSync(slugsFile, "utf8"));
const cats = ["", "France", "International", "Tech", "Sport", "Politique", "Science", "Culture"];
const queries = ["retraites", "climat", "rugby", "santé", "paris", "vaccin", "bourse", "cinéma"];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const path = (i) => {
  switch (i % 4) {
    case 0: return "/articles?limit=60&summary=1";
    case 1: return `/articles?limit=60&summary=1&category=${pick(cats)}`;
    case 2: return `/articles/${encodeURIComponent(pick(slugs))}`;
    default: return `/articles/search?q=${encodeURIComponent(pick(queries))}`;
  }
};
const times = []; let errors = 0; const statuses = {};
async function visitor(v) {
  for (let i = 0; i < Number(perVisitor); i++) {
    const t0 = performance.now();
    try {
      const response = await fetch(base + path(v + i), { signal: AbortSignal.timeout(30000) });
      await response.arrayBuffer();
      statuses[response.status] = (statuses[response.status] ?? 0) + 1;
      if (response.status >= 500) errors++;
    } catch { errors++; statuses.exception = (statuses.exception ?? 0) + 1; }
    times.push(performance.now() - t0);
  }
}
const start = performance.now();
await Promise.all(Array.from({ length: Number(concurrency) }, (_, v) => visitor(v)));
const wall = (performance.now() - start) / 1000;
times.sort((a, b) => a - b);
const q = (p) => Math.round(times[Math.min(times.length - 1, Math.floor(p * times.length))]);
console.log(JSON.stringify({ concurrency: Number(concurrency), requests: times.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: Math.round(times.at(-1)), errorRate: +(errors / times.length * 100).toFixed(2), rps: Math.round(times.length / wall), statuses }));
