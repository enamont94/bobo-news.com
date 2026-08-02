const apiUrl = process.env.BOBO_NEWS_WORKER_URL ?? "https://bobonews-automation.nessimrami123.workers.dev";
const adminSecret = process.env.ADMIN_SECRET;

async function main() {
  if (!adminSecret) throw new Error("ADMIN_SECRET is required");
  const dryRun = process.argv.includes("--dry-run");
  const limitArg = process.argv.find((value) => value.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.slice("--limit=".length)) : 100;
  const includeExternal = process.argv.includes("--migrate-external");
  const quiet = process.argv.includes("--quiet");
  let remaining = true;
  let totalAnalysed = 0;
  let totalValidated = 0;
  let totalUpdated = 0;
  while (remaining) {
    const response = await fetch(`${apiUrl}/admin/images/reconcile-local`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminSecret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ dryRun, limit, includeExternal }),
    });
    const payload = await response.json().catch(() => ({ error: `HTTP_${response.status}` })) as { analysed?: number; validated?: number; updated?: number; details?: unknown[]; error?: string };
    if (!response.ok) throw new Error(JSON.stringify(payload));
    totalAnalysed += Number(payload.analysed ?? 0);
    totalValidated += Number(payload.validated ?? 0);
    totalUpdated += Number(payload.updated ?? 0);
    if (!quiet) console.log(JSON.stringify(payload, null, 2));
    remaining = !dryRun && Number(payload.updated ?? 0) > 0;
  }
  console.log(JSON.stringify({ totalAnalysed, totalValidated, totalUpdated }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
