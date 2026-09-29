const api = (process.env.BOBONEWS_API_URL ?? "https://bobonews-automation.nessimrami123.workers.dev").replace(/\/$/, "");
const response = await fetch(`${api}/articles?limit=500&summary=1`);
if (!response.ok) throw new Error(`Catalogue HTTP ${response.status}`);
const articles = await response.json();
if (!Array.isArray(articles)) throw new Error("Catalogue invalide");

const failures = [];
let cursor = 0;
async function worker() {
  while (cursor < articles.length) {
    const item = articles[cursor++];
    const detail = await fetch(`${api}/articles/${encodeURIComponent(item.slug)}`);
    if (!detail.ok) {
      failures.push({ slug: item.slug, status: detail.status });
      continue;
    }
    const body = await detail.json();
    if (body.slug !== item.slug) failures.push({ slug: item.slug, status: "SLUG_MISMATCH" });
  }
}
await Promise.all(Array.from({ length: 12 }, worker));
console.log(JSON.stringify({ checked: articles.length, failures }, null, 2));
if (failures.length) process.exitCode = 1;
