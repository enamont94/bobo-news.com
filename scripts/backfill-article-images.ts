const apiUrl = process.env.BOBO_NEWS_WORKER_URL ?? "https://bobonews-automation.nessimrami123.workers.dev";
const adminSecret = process.env.ADMIN_SECRET;

async function main() {
  if (!adminSecret) throw new Error("ADMIN_SECRET is required");
  const dryRun = process.argv.includes("--dry-run");
  const limitArg = process.argv.find((value) => value.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.slice("--limit=".length)) : 100;
  const response = await fetch(`${apiUrl}/admin/images/reconcile-local`, {
    method: "POST",
    headers: { Authorization: `Bearer ${adminSecret}`, "Content-Type": "application/json" },
    body: JSON.stringify({ dryRun, limit }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(JSON.stringify(payload));
  console.log(JSON.stringify(payload, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
