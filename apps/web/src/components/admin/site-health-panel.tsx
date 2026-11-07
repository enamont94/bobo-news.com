"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { MIN_PUBLIC_ARTICLE_LENGTH } from "@/lib/editorial-rules";

type Check = { title: string; message: string; state: "ok" | "warning" | "unavailable"; href?: string };

async function read(path: string) {
  const response = await fetch(path, { cache: "no-store", signal: AbortSignal.timeout(20000) });
  if (response.status === 401) throw new Error("session");
  const data = await response.json();
  if (!response.ok || data.ok !== true) throw new Error("unavailable");
  return data;
}

export function SiteHealthPanel({ disabled = false }: { disabled?: boolean }) {
  const lock = useRef(false);
  const resultsHeading = useRef<HTMLParagraphElement>(null);
  const [showCorrections, setShowCorrections] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [checkedAt, setCheckedAt] = useState<string>();

  async function analyze(guide = false) {
    if (lock.current) return;
    lock.current = true;
    setShowCorrections(guide);
    setLoading(true);
    setChecks(null);
    try {
      const results = await Promise.allSettled([
        read("/api/admin/pipeline/status"),
        read("/api/admin/articles"),
        read("/api/admin/office/logs"),
      ]);
      const next: Check[] = [];
      const names = ["Service de publication", "Articles à vérifier", "Activité récente"];
      results.forEach((result, index) => {
        if (result.status === "rejected") {
          next.push({ title: names[index], state: "unavailable", message: result.reason instanceof Error && result.reason.message === "session" ? "Votre session a expiré. Reconnectez-vous pour effectuer ce contrôle." : "Contrôle indisponible. Réessayez dans quelques instants ; si cela persiste, contactez votre responsable technique." });
          return;
        }
        const data = result.value;
        if (index === 0) {
          const valid = data.data && typeof data.data === "object" && !Array.isArray(data.data) && Object.keys(data.data).length > 0 && data.data.ok !== false && !data.data.error;
          next.push({ title: names[index], state: valid ? "ok" : "unavailable", message: valid ? "Le service répond. La qualité des articles est contrôlée séparément." : "Le service répond, mais son état ne peut pas être confirmé. Contactez votre responsable technique si cela persiste." });
        } else if (index === 1) {
          if (!Array.isArray(data.articles)) {
            next.push({ title: names[index], state: "unavailable", message: "La liste des articles n’a pas pu être vérifiée. Réessayez." });
            return;
          }
          const articles = data.articles as Record<string, unknown>[];
          const active = articles.filter(a => a.status !== "archived");
          const failed = active.filter(a => a.failure_reason || a.failure_message || a.last_generation_error || a.publication_blocked_reason);
          const published = active.filter(a => a.status === "published");
          const short = published.filter(a => typeof a.content !== "string" || a.content.trim().length < MIN_PUBLIC_ARTICLE_LENGTH);
          const noImage = published.filter(a => !String(a.image_url ?? a.imageUrl ?? a.thumbnail ?? a.image ?? "").trim());
          const count = new Set([...failed, ...short, ...noImage]).size;
          next.push({ title: names[index], state: count ? "warning" : "ok", message: count ? `${count} article(s) à revoir : ${failed.length} avec une erreur ou un blocage, ${short.length} publié(s) trop court(s), ${noImage.length} publié(s) sans image renseignée. Ouvrez les articles concernés pour les corriger.` : `Aucun de ces problèmes détecté parmi les ${articles.length} articles reçus.`, href: "/admin/articles" });
        } else {
          if (!Array.isArray(data.logs)) {
            next.push({ title: names[index], state: "unavailable", message: "Le journal d’activité n’a pas pu être vérifié. Réessayez." });
            return;
          }
          const errors = data.logs.filter((log: { level?: string }) => log.level === "error").length;
          next.push({ title: names[index], state: errors ? "warning" : "ok", message: errors ? `${errors} erreur(s) dans les ${data.logs.length} dernières activités reçues. Certaines peuvent déjà être résolues. Consultez l’activité de l’équipe pour identifier l’étape concernée.` : `Aucune erreur dans les ${data.logs.length} dernières activités reçues.`, href: "/admin/office" });
        }
      });
      setChecks(next);
      setCheckedAt(new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }));
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  function resolveIssues() {
    if (!checks) {
      void analyze(true);
      return;
    }
    setShowCorrections(true);
    resultsHeading.current?.focus();
  }

  const incomplete = checks?.some(c => c.state === "unavailable");
  const warning = checks?.some(c => c.state === "warning");
  return (
    <div>
      <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">État du site</h2>
      <p className="mt-2 text-sm leading-6 text-neutral-600">Vérifiez la publication, les articles et les erreurs récentes en un clic. Aucun article ne sera modifié ni publié.</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button type="button" onClick={() => void analyze()} disabled={disabled || loading} aria-busy={loading} className="min-h-12 w-full rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
          {loading ? "Analyse en cours…" : "Analyser les problèmes"}
        </button>
        <button type="button" onClick={resolveIssues} disabled={disabled || loading} className="min-h-12 w-full rounded-xl border border-blue-700 px-5 py-3 text-sm font-semibold text-blue-800 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
          Régler les soucis
        </button>
      </div>
      <div role="status" aria-live="polite" aria-atomic="true">
        {loading && <p className="mt-3 text-sm text-neutral-600">Vérification des trois points de contrôle…</p>}
        {checks && <div className="mt-4">
          <p ref={resultsHeading} tabIndex={-1} className="font-semibold text-neutral-950">{incomplete ? "Analyse incomplète" : warning ? "Des points demandent votre attention" : "Aucun problème détecté sur les points vérifiés"}</p>
          <p className="mt-1 text-xs text-neutral-500">Vérifié à {checkedAt} · Contrôle limité aux données reçues. Les liens des images et l’ensemble du site ne sont pas testés.</p>
          {showCorrections && (warning || incomplete) && <p className="mt-2 text-sm text-neutral-700">Suivez les actions ci-dessous pour traiter les points signalés, puis relancez l’analyse.</p>}
          <ul className="mt-3 space-y-3">
            {checks.map(check => <li key={check.title} className={`rounded-xl border p-4 ${check.state === "ok" ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
              <h3 className="text-sm font-semibold text-neutral-950">{check.title} · {check.state === "ok" ? "Vérifié" : check.state === "warning" ? "À vérifier" : "Non vérifié"}</h3>
              <p className="mt-1 text-sm leading-6 text-neutral-700">{check.message}</p>
              {check.href && check.state === "warning" && <Link href={check.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-blue-800 underline">{check.href === "/admin/articles" ? (showCorrections ? "Corriger les articles" : "Voir les articles") : (showCorrections ? "Examiner les erreurs" : "Voir l’activité")}</Link>}
            </li>)}
          </ul>
        </div>}
      </div>
    </div>
  );
}
