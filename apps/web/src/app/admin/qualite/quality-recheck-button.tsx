"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function QualityRecheckButton({ id, sourceTable }: { id: string | number; sourceTable: "articles" | "article_drafts" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function recheck() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/editorial/quality/${encodeURIComponent(String(id))}/recheck?source_table=${sourceTable}`, { method: "POST" });
      const data = await response.json();
      if (!response.ok || data.ok === false) throw new Error(data.error ?? "Contrôle indisponible.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erreur inconnue.");
    } finally { setBusy(false); }
  }

  return <span className="inline-flex flex-col gap-1"><button type="button" disabled={busy} onClick={recheck} className="min-h-10 border border-neutral-900 px-3 py-2 text-neutral-950 disabled:opacity-50">{busy ? "Contrôle…" : "Relancer"}</button>{error ? <small role="alert" className="max-w-40 text-red-700">{error}</small> : null}</span>;
}
