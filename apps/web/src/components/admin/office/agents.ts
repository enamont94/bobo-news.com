export type AgentId = "veille" | "redaction" | "social" | "publication";
export type AgentStatus = "actif" | "attente" | "erreur";
export type AgentState = { id: AgentId; status: AgentStatus; lastAction: string; lastActionAt: string | null; metric: string; error: string | null };
export type OfficeData = { mode: "live" | "demo"; generatedAt: string; agents: AgentState[]; reason?: string };

export const AGENTS: Record<AgentId, { name: string; mission: string; shirt: string; skin: string; hair: string; desk: [number, number] }> = {
  veille: { name: "Veille RSS", mission: "Surveille les flux RSS des médias et repère les sujets d’actualité à traiter.", shirt: "#1d4ed8", skin: "#e0ac69", hair: "#3b2a20", desk: [-2.2, -1.6] },
  redaction: { name: "Rédaction", mission: "Rédige les articles à partir des sujets repérés, puis les fait relire avant publication.", shirt: "#f5f5f4", skin: "#c68642", hair: "#1c1917", desk: [2.2, -1.6] },
  social: { name: "Social Media", mission: "Suit la diffusion sur les réseaux sociaux et les visites qu’ils apportent au site.", shirt: "#7c3aed", skin: "#8d5524", hair: "#111827", desk: [-2.2, 1.8] },
  publication: { name: "Publication", mission: "Met en ligne les articles validés, au rythme prévu dans chaque rubrique.", shirt: "#0b2f8a", skin: "#f1c27d", hair: "#57534e", desk: [2.2, 1.8] },
};

export const AGENT_ORDER: AgentId[] = ["veille", "redaction", "social", "publication"];

export const STATUS_STYLE: Record<AgentStatus, { label: string; color: string }> = {
  actif: { label: "Actif", color: "#16a34a" },
  attente: { label: "En attente", color: "#d97706" },
  erreur: { label: "Erreur", color: "#dc2626" },
};

/** Données de démonstration, utilisées seulement si le backend ne répond pas. */
export function demoData(reason: string): OfficeData {
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  return {
    mode: "demo",
    reason,
    generatedAt: new Date().toISOString(),
    agents: [
      { id: "veille", status: "actif", lastAction: "Sujet repéré (exemple)", lastActionAt: ago(4), metric: "Exemple : 42 sujets en 24 h", error: null },
      { id: "redaction", status: "actif", lastAction: "Brouillon rédigé (exemple)", lastActionAt: ago(12), metric: "Exemple : 18 brouillons en 24 h", error: null },
      { id: "social", status: "attente", lastAction: "Visite venue des réseaux (exemple)", lastActionAt: ago(190), metric: "Exemple : 9 visites en 24 h", error: null },
      { id: "publication", status: "erreur", lastAction: "Article publié (exemple)", lastActionAt: ago(75), metric: "Exemple : 11 articles en 24 h", error: "Exemple d’erreur : créneau de publication en échec" },
    ],
  };
}
