"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Sparkles } from "lucide-react";
import { SocialIcon } from "@/components/social/social-icon";
import type { AdminSocialAccount } from "@/services/social.service";

/** Studio Bobo News : publication (carrousels, stories, fil X) et statistiques des réseaux. */
const STUDIO_URL = "https://bobo-studio.nessimrami123.workers.dev";

type Feedback = { tone: "success" | "error"; message: string } | null;

export function SocialAccountsManager({ initialAccounts, loadError }: { initialAccounts: AdminSocialAccount[]; loadError?: string }) {
  const [accounts, setAccounts] = useState(initialAccounts);
  const [drafts, setDrafts] = useState<Record<string, string>>(() => Object.fromEntries(initialAccounts.map((account) => [account.platform, account.url ?? ""])));
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(loadError ? { tone: "error", message: loadError } : null);

  async function save(account: AdminSocialAccount, patch: { url?: string; enabled?: boolean }) {
    setBusy(account.platform);
    setFeedback(null);
    try {
      const response = await fetch(`/api/admin/social/accounts/${account.platform}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) });
      const data = (await response.json().catch(() => ({}))) as { account?: AdminSocialAccount; error?: string };
      if (!response.ok || !data.account) throw new Error(data.error ?? `Erreur ${response.status}`);
      const next = data.account;
      setAccounts((items) => items.map((item) => (item.platform === next.platform ? next : item)));
      setDrafts((current) => ({ ...current, [next.platform]: next.url ?? "" }));
      const message =
        patch.url !== undefined
          ? patch.url ? `${account.label} : adresse enregistrée, l’icône apparaît sur le site.` : `${account.label} : adresse retirée du site.`
          : `${account.label} : ${patch.enabled ? "affiché" : "masqué"} sur le site.`;
      setFeedback({ tone: "success", message });
    } catch (error) {
      setFeedback({ tone: "error", message: error instanceof Error ? error.message : "Enregistrement impossible." });
    } finally {
      setBusy(null);
    }
  }

  const shown = accounts.filter((account) => account.url && account.enabled).length;

  return (
    <div className="social-admin">
      <section className="social-admin__studio">
        <div>
          <h2><Sparkles aria-hidden /> Publier et suivre les statistiques</h2>
          <p>Le Studio Bobo News prépare les carrousels et stories à partir des articles, les publie sur Instagram, Facebook, TikTok et X, et rassemble les statistiques de chaque réseau.</p>
        </div>
        <a className="social-admin__button" href={STUDIO_URL} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden /> Ouvrir le Studio</a>
      </section>

      <p className="social-admin__note">{shown ? `${shown} compte${shown > 1 ? "s" : ""} affiché${shown > 1 ? "s" : ""} sur le site.` : "Aucun compte affiché sur le site pour l’instant."} Les icônes apparaissent en bas du site, dans le menu mobile, sur la page Contact et sous chaque article (5 minutes au plus).</p>

      {feedback ? (
        <p role="status" className={`social-admin__feedback social-admin__feedback--${feedback.tone}`}>
          {feedback.tone === "success" ? <CheckCircle2 aria-hidden /> : <AlertTriangle aria-hidden />} {feedback.message}
        </p>
      ) : null}

      <section className="social-admin__grid" aria-label="Comptes">
        {accounts.map((account) => {
          const draft = drafts[account.platform] ?? "";
          const dirty = draft.trim() !== (account.url ?? "");
          return (
            <article key={account.platform} className={`social-admin__card${account.enabled ? "" : " social-admin__card--hidden"}`}>
              <header>
                <span className="social-admin__logo"><SocialIcon platform={account.platform} /></span>
                <div>
                  <h2>{account.label}</h2>
                  <p>{account.url ? account.url.replace(/^https:\/\/(www\.)?/, "") : "Aucun compte enregistré"}</p>
                </div>
                <span className={`social-admin__chip social-admin__chip--${account.url && account.enabled ? "ok" : "idle"}`}>{account.url ? (account.enabled ? "Sur le site" : "Masqué") : "Non renseigné"}</span>
              </header>
              <form
                className="social-admin__url"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (dirty) save(account, { url: draft.trim() });
                }}
              >
                <label htmlFor={`url-${account.platform}`}>Adresse du compte</label>
                <div>
                  <input id={`url-${account.platform}`} type="url" inputMode="url" placeholder={account.example} value={draft} onChange={(event) => setDrafts((current) => ({ ...current, [account.platform]: event.target.value }))} />
                  <button type="submit" className="social-admin__button social-admin__button--small" disabled={!dirty || busy !== null}>
                    {busy === account.platform ? <Loader2 className="spin" aria-hidden /> : null} Enregistrer
                  </button>
                </div>
                {account.url ? <a href={account.url} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden /> Ouvrir le compte</a> : null}
              </form>
              <div className="social-admin__toggles">
                <label>
                  <input type="checkbox" checked={account.enabled} disabled={busy !== null} onChange={(event) => save(account, { enabled: event.target.checked })} />
                  Afficher sur le site
                </label>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
