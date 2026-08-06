const apiUrl = (process.env.BOBO_NEWS_WORKER_URL ?? "https://bobonews-automation.nessimrami123.workers.dev").replace(/\/$/, "");
async function main() {
  const adminSecret = process.env.ADMIN_SECRET;
  if (!adminSecret) throw new Error("ADMIN_SECRET is required");
  const args = process.argv.slice(2);
  const option = (name: string) => args.find((value) => value.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? process.env[`npm_config_${name}`];
  const dryRun = args.includes("--dry-run") || process.env.npm_config_dry_run === "true";
  const limit = Number(option("limit") ?? 10);
  const category = option("category");
  const articleId = option("article-id");
  const status = option("status");
  const retryFailed = args.includes("--retry-failed") || process.env.npm_config_retry_failed === "true";
  const response = await fetch(`${apiUrl}/images/backfill`, {
    method: "POST", headers: { Authorization: `Bearer ${adminSecret}`, "Content-Type": "application/json" },
    body: JSON.stringify({ dryRun, limit, category, articleId, status: status ?? (retryFailed ? "failed" : undefined), replaceGenericStock: true }),
  });
  const payload = await response.json().catch(() => ({ error: `HTTP_${response.status}` }));
  if (!response.ok) throw new Error(JSON.stringify(payload));
  console.log(JSON.stringify(payload, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
