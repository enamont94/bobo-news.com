"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Archive, LoaderCircle, Eye, Lock, LockOpen, Pencil, RefreshCw, RotateCcw, ShieldAlert, ShieldCheck, UploadCloud, Wrench } from "lucide-react";
import { getArticleCompliance } from "@/lib/editorial-rules";
import type { Article } from "@/lib/types";

type ActionResult = {
  ok?: boolean;
  error?: string;
  message?: string;
  result?: {
    details?: Array<{
      title?: string;
      contentLengthBefore?: number;
      contentLengthAfter?: number;
      imageKindBefore?: string | null;
      imageKindAfter?: string | null;
      publicationBlockedReasonAfter?: string | null;
      publicConforming?: boolean;
    }>;
    report?: {
      valid?: boolean;
      reasons?: string[];
      contentLength?: number;
      imageStatus?: string;
      score?: number;
    };
  };
};

export function AdminArticleActions({ article, compact = false }: { article: Article; compact?: boolean }) {
  const router = useRouter();
  const actionLock = useRef(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const compliance = useMemo(() => getArticleCompliance(article), [article]);
  const editoriallyConform = compliance.issues.length === 0;
  const previewHref = article.status === "published" && compliance.isConform ? `/articles/${article.slug}` : `/admin/articles/${article.id}/edit`;

  async function runAction(action: string, endpoint: string, body?: Record<string, unknown>) {
    if (actionLock.current) return;
    actionLock.current = true;
    setPendingAction(action);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await response.json().catch(() => null)) as ActionResult | null;

      if (!response.ok || data?.ok === false) {
        throw new Error(data?.error ?? data?.message ?? `Action refusee (HTTP ${response.status}).`);
      }

      const detail = data?.result?.details?.[0];
      if (action === "repair" && detail) {
        setMessage(
          `Article repare. Contenu: ${(detail.contentLengthBefore ?? 0).toLocaleString("fr-FR")} -> ${(detail.contentLengthAfter ?? 0).toLocaleString("fr-FR")}. Image: ${detail.imageKindBefore ?? "n/a"} -> ${detail.imageKindAfter ?? "n/a"}. ${detail.publicationBlockedReasonAfter ? `Encore bloque: ${detail.publicationBlockedReasonAfter}.` : "Article conforme, pret a publier."}`,
        );
      } else if (action === "recalculate" && data?.result?.report) {
        const report = data.result.report;
        setMessage(report.valid ? "Article conforme, pret a publier." : `Article bloque : ${(report.reasons ?? ["raison inconnue"]).join(", ")}.`);
      } else {
        setMessage(actionSuccessLabels[action] ?? "Action terminee.");
      }

      router.refresh();
    } catch (err) {
      const text = err instanceof Error ? err.message : "Erreur inattendue.";
      setError(text);
      console.error(`[AdminArticleActions] ${action} failed`, err);
    } finally {
      actionLock.current = false;
      setPendingAction(null);
    }
  }

  function publishIfConform() {
    if (!editoriallyConform) {
      setMessage(null);
      setError(`Publication impossible : ${compliance.reasons.join(", ")}.`);
      return;
    }

    void runAction("publish", `/api/admin/articles/${encodeURIComponent(article.id)}/publish`);
  }

  function forcePublish() {
    const confirmed = window.confirm("Cet article ne respecte pas les criteres editoriaux. Voulez-vous vraiment le publier ?");
    if (!confirmed) return;

    const reason = compliance.reasons.length
      ? `Publication forcee malgre : ${compliance.reasons.join(", ")}`
      : "Publication forcee depuis le back-office.";
    void runAction("force", `/api/admin/articles/${encodeURIComponent(article.id)}/force-publish`, { reason });
  }

  function approveSensitive() {
    const confirmed = window.confirm(`Valider ce sujet sensible ?\n\n« ${article.title} »\n\nConfirmez que vous avez relu l'article. Il pourra ensuite être publié automatiquement s'il passe les autres contrôles : faits, doublons, relecture et image.`);
    if (!confirmed) return;
    void runAction("approve-sensitive", `/api/admin/drafts/${encodeURIComponent(article.id)}/approve-sensitive`);
  }

  const buttonBase = compact
    ? "inline-flex min-h-11 items-center gap-1 rounded-lg border border-neutral-300 px-2 text-xs font-semibold text-neutral-700 hover:border-neutral-950 disabled:opacity-50"
    : "inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-neutral-300 px-3 text-sm font-semibold text-neutral-700 hover:border-neutral-950 disabled:opacity-50";
  const iconClassName = compact ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        <Link href={previewHref} className={buttonBase} target={previewHref.startsWith("/articles/") ? "_blank" : undefined}>
          <Eye className={iconClassName} /> Voir
        </Link>
        <Link href={`/admin/articles/${article.id}/edit`} className={buttonBase}>
          <Pencil className={iconClassName} /> Modifier
        </Link>
        {article.status === "published" ? (
          <button type="button" disabled={Boolean(pendingAction)} onClick={() => runAction("unpublish", `/api/admin/articles/${encodeURIComponent(article.id)}/unpublish`)} className={buttonBase}>
            <RotateCcw className={iconClassName} /> Dépublier
          </button>
        ) : (
          <button type="button" disabled={Boolean(pendingAction)} onClick={publishIfConform} className={buttonBase}>
            <UploadCloud className={iconClassName} /> Publier
          </button>
        )}
        {article.sensitiveApproval === "required" ? (
          <button type="button" disabled={Boolean(pendingAction)} onClick={approveSensitive} className={`${buttonBase} border-amber-400 bg-amber-50 text-amber-900 hover:border-amber-700`}>
            <ShieldCheck className={iconClassName} /> Valider ce sujet sensible
          </button>
        ) : article.sensitiveApproval === "approved" ? (
          <span className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-emerald-700"><ShieldCheck className={iconClassName} /> Sujet sensible validé</span>
        ) : null}
      </div>
      <details className="rounded-lg border border-neutral-200 p-2">
        <summary className="min-h-11 cursor-pointer text-xs font-semibold text-neutral-700">Autres actions</summary>
        <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={Boolean(pendingAction)} onClick={() => runAction("repair", `/api/admin/articles/${encodeURIComponent(article.id)}/repair`)} className={buttonBase}>
          <Wrench className={iconClassName} /> Réparer
        </button>
        <button type="button" disabled={Boolean(pendingAction)} onClick={() => runAction("recalculate", `/api/admin/articles/${encodeURIComponent(article.id)}/recalculate`)} className={buttonBase}>
          <RefreshCw className={iconClassName} /> Vérifier la qualité
        </button>
        {article.imageUrl ? <>
          <button type="button" disabled={Boolean(pendingAction)} onClick={() => runAction("lock", "/api/admin/illustrations", { action: "lock", articleId: article.id })} className={buttonBase}>
            <Lock className={iconClassName} /> Garder cette image
          </button>
          <button type="button" disabled={Boolean(pendingAction)} onClick={() => runAction("unlock", "/api/admin/illustrations", { action: "unlock", articleId: article.id })} className={buttonBase}>
            <LockOpen className={iconClassName} /> Autoriser son remplacement
          </button>
        </> : null}
        {!editoriallyConform ? (
          <button type="button" disabled={Boolean(pendingAction)} onClick={forcePublish} className={`${buttonBase} border-red-300 bg-red-50 text-red-800 hover:border-red-700`}>
            <ShieldAlert className={iconClassName} /> Forcer la publication
          </button>
        ) : null}
        {article.status !== "archived" ? (
          <button type="button" disabled={Boolean(pendingAction)} onClick={() => runAction("archive", `/api/admin/articles/${encodeURIComponent(article.id)}/archive`)} className={buttonBase}>
            <Archive className={iconClassName} /> Archiver
          </button>
        ) : null}
        </div>
      </details>
      <div role="status" aria-live="polite" aria-atomic="true">
        {pendingAction ? <p className="flex items-center gap-2 text-sm font-medium text-neutral-600"><LoaderCircle aria-hidden="true" className="h-4 w-4 shrink-0 motion-safe:animate-spin" />{actionPendingLabels[pendingAction] ?? "Action en cours…"} Patientez jusqu’au résultat.</p> : null}
        {message ? <p className="text-sm font-medium text-emerald-700">{message}</p> : null}
      </div>
      {error ? <p role="alert" className="text-sm font-medium text-red-700">{error}</p> : null}
    </div>
  );
}

const actionSuccessLabels: Record<string, string> = {
  publish: "Article publie avec succes.",
  force: "Article publie avec succes. Badge Publication forcee enregistre.",
  unpublish: "Article depublie avec succes.",
  archive: "Article archive avec succes.",
  lock: "Image verrouillée : elle ne sera plus remplacée.",
  unlock: "Image déverrouillée.",
  "approve-sensitive": "Sujet sensible validé. L’article passera les autres contrôles avant d’être publié.",
};

const actionPendingLabels: Record<string, string> = {
  publish: "Publication en cours…",
  unpublish: "Retrait de la publication en cours…",
  repair: "Réparation de l’article en cours…",
  recalculate: "Vérification de la qualité en cours…",
  archive: "Archivage en cours…",
  force: "Publication forcée en cours…",
  "approve-sensitive": "Validation du sujet sensible en cours…",
};
