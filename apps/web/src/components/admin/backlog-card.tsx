"use client";

import { useCallback, useEffect, useState } from "react";

type Backlog = { status: "running" | "done" | "stopped"; limit: number; budgetUsd: number; processed: number; published: number; skipped: Record<string, number>; note: string | null };

const SKIPPED: Record<string, string> = {
  SENSITIVE_REQUIRES_HUMAN: "sujet sensible, à valider par vous", DUPLICATE_RECENT: "sujet déjà publié", FACT_CHECK_REQUIRED: "faits à vérifier", AI_SHARE_REACHED: "part d’images IA du jour atteinte", PHOTO_NO_VALID_IMAGE: "aucune image validée",
  REVIEW_REJECTED: "refusé à la relecture", ALREADY_HANDLED: "déjà traité", ERROR: "erreur technique", OUTDATED: "actualité dépassée", SOURCE_DATE_OR_NAME: "source trop ancienne",
};
const STATUS = { running: "En cours", done: "Terminé", stopped: "Arrêté" };
const button = "min-h-11 rounded-md border border-neutral-300 px-4 text-sm font-medium text-neutral-950 hover:bg-neutral-50 disabled:opacity-50";

export function BacklogCard({ enabled }: { enabled: boolean }) {
  const [backlog, setBacklog] = useState<Backlog | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setBacklog(((await (await fetch("/api/admin/editorial/backlog", { cache: "no-store" })).json()) as { backlog?: Backlog | null }).backlog ?? null); } catch { /* prochain passage */ }
  }, []);
  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), 30_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  const act = async (body: Record<string, unknown>, done: string) => {
    setBusy(true); setMessage("");
    try {
      const result = await (await fetch("/api/admin/editorial/backlog", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json() as { ok: boolean; error?: string };
      setMessage(result.ok ? done : `Échec : ${result.error ?? "erreur inconnue"}`);
      await load();
    } catch { setMessage("Échec : serveur injoignable."); } finally { setBusy(false); }
  };
  const publishAll = () => {
    if (window.confirm("Publier tous les brouillons de moins de 7 jours qui passent les contrôles, avec un budget d’images de 10 $ au plus ?")) void act({ action: "start", limit: 500, budgetUsd: 10 }, "Publication lancée.");
  };
  const running = backlog?.status === "running";

  return (
    <section className="rounded-md border border-neutral-200 bg-white p-5">
      <h2 className="text-lg font-semibold text-neutral-950">Brouillons en attente</h2>
      <p className="mt-1 text-sm text-neutral-600">Brouillons de moins de 7 jours, un par un : image, vérification des faits, relecture, puis publication. Doublons, sujets sensibles et annonces dépassées sont laissés de côté.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {running
          ? <button type="button" className={button} disabled={busy} onClick={() => void act({ action: "stop" }, "Arrêt demandé.")}>Arrêter</button>
          : <>
            <button type="button" className={button} disabled={busy || !enabled} onClick={() => void act({ action: "start", limit: 5, budgetUsd: 1 }, "Essai lancé.")}>Essayer sur 5 articles</button>
            <button type="button" className={button} disabled={busy || !enabled} onClick={publishAll}>Tout publier</button>
          </>}
      </div>
      {message ? <p className="mt-3 text-sm font-medium text-neutral-900" role="status">{message}</p> : null}
      {backlog ? <div className="mt-4 text-sm text-neutral-700">
        <p>{STATUS[backlog.status]} : {backlog.published} publié(s) sur {backlog.processed} examiné(s).{backlog.note ? ` ${backlog.note}.` : ""}</p>
        {Object.keys(backlog.skipped).length ? <ul className="mt-2 list-disc pl-5 text-xs text-neutral-600">{Object.entries(backlog.skipped).map(([reason, n]) => <li key={reason}>{n} : {SKIPPED[reason] ?? reason}</li>)}</ul> : null}
      </div> : null}
    </section>
  );
}
