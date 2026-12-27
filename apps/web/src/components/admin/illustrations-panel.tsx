"use client";

import { useCallback, useEffect, useState } from "react";
import { BacklogCard } from "@/components/admin/backlog-card";
import { generatedVariant, isGeneratedImageUrl } from "@/lib/generated-image";

type Row = Record<string, string | number | null>;
type Status = {
  ok: boolean; error?: string; enabled: boolean; keyConfigured: boolean; threshold: number;
  models: { image: string[]; vision: string[] };
  breaker: { state: string; lastError: string | null };
  limits: { daily: number; monthly: number; backfill: number };
  share?: { max: number; daily?: number | null; ai: number; real: number };
  spend: { usd: number; backfillUsd: number; calls: number; monthUsd: number };
  week: Row[]; rejections: Row[]; audits: Row[]; publishedTotal: number; notAudited?: number;
  held: Array<Row & { claims: string[] }>; recent: Row[]; repairs: Row[];
};

const REASONS: Record<string, string> = {
  MISLEADING: "trompeuse", UNRELATED: "hors sujet", FALSE_ATTRIBUTION: "attribution fausse", NO_IMAGE: "sans image", UNREADABLE: "illisible",
  THIRD_PARTY_MARK: "logo ou texte d’un tiers", DUPLICATE: "déjà utilisée", LOOSE_SUBJECT: "lien trop faible avec le sujet", RIGHTS_UNVERIFIED: "droits non vérifiés", GENERIC_VISUAL: "visuel générique", EDITOR_REQUEST: "demande de la rédaction",
};
const ACTIONS: Record<string, string> = {
  repair: "à remplacer", retry: "contrôle à refaire", unreviewed: "à contrôler par la rédaction", replaced: "remplacée", generic: "visuel générique posé", kept: "conservée après 3 refus", locked: "verrouillée par la rédaction", fact_check: "faits à vérifier", rolled_back: "ancienne image rétablie",
};
const GENERATION: Record<string, string> = { accepted: "publiée", rejected: "refusée", pending_review: "contrôle en attente" };
const usd = (value: number) => `${value.toFixed(2).replace(".", ",")} $`;
const labels = (reasons: unknown) => String(reasons ?? "").split(",").filter(Boolean).map((reason) => REASONS[reason] ?? reason).join(", ");

export function IllustrationsPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setStatus(await (await fetch("/api/admin/illustrations", { cache: "no-store" })).json() as Status); }
    catch { setStatus({ ok: false, error: "Worker injoignable" } as Status); }
  }, []);
  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), 60_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  const act = async (action: string, articleId?: number, done = "Demande enregistrée.") => {
    setBusy(true); setMessage("");
    try {
      const result = await (await fetch("/api/admin/illustrations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, articleId }) })).json() as { ok: boolean; error?: string };
      setMessage(result.ok ? done : `Échec : ${result.error ?? "erreur inconnue"}`);
      await load();
    } catch { setMessage("Échec : serveur injoignable."); } finally { setBusy(false); }
  };

  if (!status) return <p className="text-sm text-neutral-600">Chargement…</p>;
  if (!status.ok) return <p className="text-sm text-red-700">Suivi indisponible : {status.error ?? "erreur"}</p>;

  const count = (rows: Row[], key: string, value: string) => Number(rows.find((row) => row[key] === value)?.n ?? 0);
  const audited = status.audits.reduce((sum, row) => sum + Number(row.n), 0);
  const state = !status.keyConfigured ? "Clé Gemini absente : photos vérifiées et visuel générique seulement"
    : !status.enabled ? "Générateur désactivé" : status.breaker.state !== "closed" ? `En pause : ${status.breaker.lastError ?? "erreur du fournisseur"}` : "Actif";

  return (
    <div className="space-y-6">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className={title}>État du générateur</h2>
            <p className="mt-1 text-sm text-neutral-700" role="status">{state}</p>
            <p className="mt-1 text-xs text-neutral-500">Note minimale {status.threshold}/100, trois essais au plus. Modèle préféré : {status.models.image[0]}.</p>
          </div>
          <button type="button" className={button} disabled={busy} onClick={() => void act("run", undefined, "Passage lancé.")}>Lancer un passage</button>
        </div>
        {message ? <p className="mt-3 text-sm font-medium text-neutral-900" role="status">{message}</p> : null}
        <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Dépense du jour (estimée)" value={`${usd(status.spend.usd)} / ${usd(status.limits.daily)}`} />
          <Stat label="Dont anciennes images" value={`${usd(status.spend.backfillUsd)} / ${usd(status.limits.backfill)}`} />
          <Stat label="Dépense du mois (estimée)" value={`${usd(status.spend.monthUsd)} / ${usd(status.limits.monthly)}`} />
          {status.share ? <Stat label="Images IA du jour" value={`${status.share.ai} sur ${status.share.ai + status.share.real} (${status.share.daily != null ? status.share.daily : `${Math.round(status.share.max * 100)} %`} au plus)`} /> : null}
          <Stat label="Appels du jour" value={status.spend.calls} />
          <Stat label="Publiées (7 jours)" value={count(status.week, "status", "accepted")} />
          <Stat label="Refusées (7 jours)" value={count(status.week, "status", "rejected")} />
          <Stat label="Articles audités" value={`${audited} / ${status.publishedTotal}`} />
          <Stat label="Images à remplacer" value={count(status.audits, "action", "repair")} />
        </dl>
        {status.notAudited ? <p className="mt-4 text-xs text-neutral-600">{status.notAudited} article(s) publié(s) à la main ne sont pas couverts par l’audit automatique.</p> : null}
        {status.rejections.length ? <p className="mt-4 text-xs text-neutral-600">Motifs de refus : {status.rejections.map((row) => `${row.reason} (${row.n})`).join(", ")}</p> : null}
      </section>

      <BacklogCard enabled={status.enabled} />

      <section className={card}>
        <h2 className={title}>Articles isolés : faits à vérifier</h2>
        <p className="mt-1 text-sm text-neutral-600">Le fait central n’est confirmé par aucune source enregistrée. Un brouillon ne sera pas publié tant qu’il n’est pas approuvé ; un article déjà en ligne reste visible jusqu’à votre décision.</p>
        {status.held.length ? <ul className="mt-4 divide-y divide-neutral-200">
          {status.held.map((row) => <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
            <div className="min-w-0 max-w-2xl">
              <p className="text-sm font-medium text-neutral-950">{row.title} <span className="font-normal text-neutral-500">({row.status === "published" ? "en ligne" : "brouillon"})</span></p>
              <p className="mt-1 text-xs text-neutral-600">{row.claims.join(" · ") || "Affirmation centrale absente des sources."}</p>
            </div>
            <button type="button" className={button} disabled={busy} onClick={() => void act("approve-facts", Number(row.id), "Faits approuvés.")}>Faits vérifiés, approuver</button>
          </li>)}
        </ul> : <p className="mt-4 text-sm text-neutral-600">Aucun article isolé.</p>}
      </section>

      <section className={card}>
        <h2 className={title}>Dernières générations</h2>
        {status.recent.length ? <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {status.recent.map((row) => {
            const url = typeof row.image_url === "string" ? row.image_url : null;
            return <li key={row.id} className="rounded border border-neutral-200 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {isGeneratedImageUrl(url) ? <img src={generatedVariant(url, "thumb-480.webp")} alt="" width={480} height={270} loading="lazy" className="aspect-video w-full rounded object-cover" /> : null}
              <p className="mt-2 text-sm font-medium text-neutral-950">{row.title ?? row.article_key}</p>
              <p className="mt-1 text-xs text-neutral-600">Essai {row.attempt} : {GENERATION[String(row.status)] ?? row.status}{row.score === null ? "" : `, ${row.score}/100`}{row.reject_reason ? ` (${row.reject_reason})` : ""}</p>
              {isGeneratedImageUrl(url) ? <p className="mt-2 flex flex-wrap gap-3 text-xs"><a className="underline" href={url}>Article</a><a className="underline" href={generatedVariant(url, "og.jpg")}>Partage</a><a className="underline" href={generatedVariant(url, "instagram.jpg")}>Instagram</a><a className="underline" href={generatedVariant(url, "story.jpg")}>Story</a></p> : null}
            </li>;
          })}
        </ul> : <p className="mt-4 text-sm text-neutral-600">Aucune image générée pour le moment.</p>}
      </section>

      <section className={card}>
        <h2 className={title}>Audit des images publiées</h2>
        {status.repairs.length ? <ul className="mt-4 divide-y divide-neutral-200">
          {status.repairs.map((row) => <li key={row.article_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0 max-w-2xl">
              <a className="text-sm font-medium text-neutral-950 underline" href={`/articles/${row.slug}`}>{row.title}</a>
              <p className="mt-1 text-xs text-neutral-600">{ACTIONS[String(row.action)] ?? row.action}{row.reasons ? ` : ${labels(row.reasons)}` : ""}</p>
            </div>
            <div className="flex flex-wrap gap-2">
            {row.locked ? null : row.action === "replaced" || row.action === "generic"
              ? <button type="button" className={button} disabled={busy} onClick={() => void act("rollback", Number(row.article_id), "Ancienne image rétablie.")}>Rétablir l’ancienne</button>
              : <button type="button" className={button} disabled={busy || !status.enabled} onClick={() => void act("regenerate", Number(row.article_id), "Génération lancée.")}>Générer maintenant</button>}
              <button type="button" className={button} disabled={busy} onClick={() => void act(row.locked ? "unlock" : "lock", Number(row.article_id), row.locked ? "Image déverrouillée." : "Image verrouillée : elle ne sera plus remplacée.")}>{row.locked ? "Déverrouiller" : "Garder cette image"}</button>
            </div>
          </li>)}
        </ul> : <p className="mt-4 text-sm text-neutral-600">Aucun problème relevé pour le moment.</p>}
      </section>
    </div>
  );
}

const card = "rounded-md border border-neutral-200 bg-white p-5";
const title = "text-lg font-semibold text-neutral-950";
const button = "min-h-11 rounded-md border border-neutral-300 px-4 text-sm font-medium text-neutral-950 hover:bg-neutral-50 disabled:opacity-50";

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded border border-neutral-200 p-3"><dt className="text-xs text-neutral-600">{label}</dt><dd className="mt-1 text-base font-semibold text-neutral-950">{value}</dd></div>;
}
