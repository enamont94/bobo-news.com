const apiUrl = (process.env.BOBO_NEWS_WORKER_URL ?? "https://bobonews-automation.nessimrami123.workers.dev").replace(/\/$/, "");

async function main() {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) throw new Error("ADMIN_SECRET is required");
  const args = process.argv.slice(2);
  const value = (name: string) => args.find((arg) => arg.startsWith(`--${name}=`))?.split("=").slice(1).join("=");
  const dryRun = !args.includes("--apply") || args.includes("--dry-run");
  const response = await fetch(`${apiUrl}/images/backfill`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({ dryRun, limit: Number(value("limit") ?? 20), status: value("status"), category: value("category"), articleId: value("article-id"), replaceGenericStock: true }),
  });
  const payload = await response.json().catch(() => ({ error: `HTTP_${response.status}` }));
  if (!response.ok) throw new Error(JSON.stringify(payload));
  console.log(JSON.stringify(payload, null, 2));
}

main().catch((error) => { console.error("[IMAGE_REPAIR_FATAL]", error); process.exitCode = 1; });
