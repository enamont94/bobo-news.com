export {};

const baseUrl = (process.env.BACKFILL_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const dryRun = process.env.BACKFILL_DRY_RUN !== "false";
const limit = Number(process.env.BACKFILL_LIMIT ?? "0");

async function main() {
  if (process.env.IMAGE_SEARCH_ENABLED !== "true") {
    throw new Error("IMAGE_SEARCH_ENABLED=true est requis.");
  }
  if (!process.env.SERPER_API_KEY) {
    throw new Error("SERPER_API_KEY est requis côté serveur.");
  }

  const response = await fetch(`${baseUrl}/api/admin/images/backfill`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dryRun, includeStock: true, limit: limit > 0 ? limit : undefined, status: "published" }),
  });
  const payload = await response.json() as {
    ok?: boolean;
    details?: Array<{ title?: string; searchQuery?: string; provider?: string; imageUrl?: string | null; saved?: boolean; downloaded?: boolean; skipped?: boolean }>;
    processedCount?: number;
    backfilledCount?: number;
    wouldBackfillCount?: number;
  };

  if (!response.ok || !payload.ok) throw new Error(`Backfill HTTP ${response.status}`);

  for (const item of payload.details ?? []) {
    console.log(`${item.title ?? "(sans titre)"}\t${item.searchQuery ?? ""}\t${item.provider ?? ""}\t${item.imageUrl ?? ""}\ttéléchargé ${item.downloaded ? "oui" : "non"}`);
  }
  console.log(JSON.stringify({
    dryRun,
    articlesTraites: payload.processedCount ?? 0,
    reussis: payload.backfilledCount ?? 0,
    aSauvegarder: payload.wouldBackfillCount ?? 0,
    requetesConsommees: payload.details?.filter((item) => item.provider === "serper").length ?? 0,
    budget: 2500,
  }, null, 2));
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
