import { NextResponse } from "next/server";
import { callWorkerAdmin } from "@/lib/worker-admin";
import type { AgentLog } from "@/components/admin/office/agents";

export const dynamic = "force-dynamic";

/** Journal des agents, filtrable par agent et paginé (« before » = id de la dernière entrée lue). */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = new URLSearchParams({ limit: "40" });
  const agent = params.get("agent");
  const before = params.get("before");
  if (agent && /^(veille|redaction|social|publication)$/.test(agent)) query.set("agent", agent);
  if (before && /^\d+$/.test(before)) query.set("before", before);
  const result = await callWorkerAdmin<{ logs?: AgentLog[] }>(`/admin/agent-logs?${query}`);
  return NextResponse.json({ ok: result.ok, logs: result.data.logs ?? [], error: result.ok ? undefined : result.data.error }, { status: result.ok ? 200 : 502, headers: { "cache-control": "no-store" } });
}
