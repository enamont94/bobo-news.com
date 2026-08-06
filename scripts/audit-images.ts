const apiUrl = (process.env.BOBO_NEWS_WORKER_URL ?? "https://bobonews-automation.nessimrami123.workers.dev").replace(/\/$/, "");

async function main() {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) throw new Error("ADMIN_SECRET is required");
  const response = await fetch(`${apiUrl}/admin/images/audit`, { headers: { Authorization: `Bearer ${secret}`, accept: "application/json" } });
  const payload = await response.json().catch(() => ({ error: `HTTP_${response.status}` }));
  if (!response.ok) throw new Error(JSON.stringify(payload));
  console.log(JSON.stringify(payload, null, 2));
}

main().catch((error) => { console.error("[IMAGE_AUDIT_FATAL]", error); process.exitCode = 1; });
