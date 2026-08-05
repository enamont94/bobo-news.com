const apiUrl = (process.env.BOBO_NEWS_WORKER_URL ?? "https://bobonews-automation.nessimrami123.workers.dev").replace(/\/$/, "");
const adminSecret = process.env.ADMIN_SECRET;
if (!adminSecret) throw new Error("ADMIN_SECRET is required");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const limit = Number(args.find((value) => value.startsWith("--limit="))?.split("=")[1] ?? 10);
const category = args.find((value) => value.startsWith("--category="))?.split("=").slice(1).join("=");
const articleId = args.find((value) => value.startsWith("--article-id="))?.split("=")[1];
const response = await fetch(`${apiUrl}/images/backfill`, {
  method: "POST", headers: { Authorization: `Bearer ${adminSecret}`, "Content-Type": "application/json" },
  body: JSON.stringify({ dryRun, limit, category, articleId }),
});
const payload = await response.json().catch(() => ({ error: `HTTP_${response.status}` }));
if (!response.ok) throw new Error(JSON.stringify(payload));
console.log(JSON.stringify(payload, null, 2));
