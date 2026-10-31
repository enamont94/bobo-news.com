import "server-only";

import { demoData, type AgentState, type OfficeData } from "@/components/admin/office/agents";
import { callWorkerAdmin } from "@/lib/worker-admin";

/** État réel des agents (Worker) ; mode démo, signalé comme tel, si le Worker ne répond pas. */
export async function getOfficeData(): Promise<OfficeData> {
  const result = await callWorkerAdmin<{ agents?: AgentState[]; generatedAt?: string }>("/admin/office", {}, 8000);
  if (result.ok && result.data.agents?.length === 4) {
    return { mode: "live", generatedAt: result.data.generatedAt ?? new Date().toISOString(), agents: result.data.agents };
  }
  return demoData(result.data.error ?? `Backend indisponible (${result.status})`);
}
