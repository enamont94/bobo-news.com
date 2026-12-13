/**
 * Journal d'activité des 4 agents (table D1 `agent_logs`), alimenté par la
 * chaîne réelle : collecte RSS, rédaction et relecture, publication, partages.
 * L'écriture ne doit jamais faire échouer la chaîne : toute erreur est avalée.
 */

export type AgentName = "veille" | "redaction" | "social" | "publication" | "superviseur";
export type LogLevel = "info" | "success" | "warning" | "error";

export type AgentLogRow = { id: number; agent: AgentName; level: LogLevel; action: string; detail: string | null; ref: string | null; created_at: string };

type LogEnv = { DB: D1Database };

export const AGENT_NAMES: readonly AgentName[] = ["veille", "redaction", "social", "publication", "superviseur"];
const LEVELS: readonly LogLevel[] = ["info", "success", "warning", "error"];
const RETENTION_DAYS = 30;

let schemaPromise: Promise<void> | null = null;

export function ensureAgentLogsSchema(env: LogEnv) {
  schemaPromise ??= (async () => {
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS agent_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        agent TEXT NOT NULL,
        level TEXT NOT NULL,
        action TEXT NOT NULL,
        detail TEXT,
        ref TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `).run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_agent_logs_agent_created ON agent_logs(agent, created_at)").run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_agent_logs_created ON agent_logs(created_at)").run();
  })().catch((error) => {
    schemaPromise = null;
    throw error;
  });
  return schemaPromise;
}

export function clip(value: unknown, max: number) {
  if (value === null || value === undefined) return null;
  const text = String(value).replace(/\s+/g, " ").trim();
  return text ? (text.length > max ? `${text.slice(0, max - 1)}…` : text) : null;
}

/** Ajoute une entrée au journal. Ne lève jamais d'erreur. */
export async function logAgent(env: LogEnv, agent: AgentName, level: LogLevel, action: string, detail?: unknown, ref?: unknown) {
  try {
    if (!AGENT_NAMES.includes(agent) || !LEVELS.includes(level)) return;
    await ensureAgentLogsSchema(env);
    await env.DB.prepare("INSERT INTO agent_logs (agent, level, action, detail, ref, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(agent, level, clip(action, 240) ?? "—", clip(detail, 600), clip(ref, 200), new Date().toISOString())
      .run();
  } catch (error) {
    console.warn(JSON.stringify({ stage: "agent_logs", event: "write_failed", agent, error: error instanceof Error ? error.message : String(error) }));
  }
}

export async function purgeAgentLogs(env: LogEnv) {
  try {
    await ensureAgentLogsSchema(env);
    await env.DB.prepare("DELETE FROM agent_logs WHERE created_at < ?").bind(new Date(Date.now() - RETENTION_DAYS * 86_400_000).toISOString()).run();
  } catch {
    /* facultatif */
  }
}

export async function recentAgentLogs(env: LogEnv, options: { agent?: AgentName; limit?: number; before?: number } = {}) {
  await ensureAgentLogsSchema(env);
  const limit = Math.min(200, Math.max(1, options.limit ?? 50));
  const clauses: string[] = [];
  const args: unknown[] = [];
  if (options.agent) {
    clauses.push("agent = ?");
    args.push(options.agent);
  }
  if (options.before) {
    clauses.push("id < ?");
    args.push(options.before);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const { results } = await env.DB.prepare(`SELECT * FROM agent_logs ${where} ORDER BY id DESC LIMIT ?`).bind(...args, limit).all<AgentLogRow>();
  return results ?? [];
}

export function presentLog(row: AgentLogRow) {
  return { id: row.id, agent: row.agent, level: row.level, action: row.action, detail: row.detail, ref: row.ref, at: row.created_at };
}

const SHARE_NETWORKS: Record<string, string> = { facebook: "Facebook", x: "X", twitter: "X", linkedin: "LinkedIn", whatsapp: "WhatsApp", telegram: "Telegram", copy: "lien copié", native: "partage du téléphone" };

/** Libellé lisible d'un partage (réseau + page). */
export function describeShare(network: unknown, path: unknown) {
  const key = String(network ?? "").toLowerCase();
  const label = SHARE_NETWORKS[key] ?? (key ? key : "réseau inconnu");
  return { action: key === "copy" ? `Lien copié : ${clip(path, 160) ?? "/"}` : `Partage sur ${label} : ${clip(path, 160) ?? "/"}`, network: label };
}
