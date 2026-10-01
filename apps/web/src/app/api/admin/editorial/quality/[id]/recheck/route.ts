import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sourceTable = new URL(request.url).searchParams.get("source_table") === "article_drafts" ? "article_drafts" : "articles";
  const result = await callWorker(`/admin/editorial/quality/${encodeURIComponent(id)}/recheck?source_table=${sourceTable}`, { method: "POST" });
  return NextResponse.json(result.ok ? result.data : { ok: false, error: result.message }, { status: result.ok ? 200 : result.status || 502 });
}
