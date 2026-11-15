"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, KeyRound, Link2, Loader2, RefreshCw, Send } from "lucide-react";
import { SocialIcon } from "@/components/social/social-icon";
import type { AdminSocialAccount, AdminSocialData, AdminSocialPost } from "@/services/social.service";

const STUDIO_URL = "https://gestionbobo-newscom.vercel.app";

type Feedback = { tone: "success" | "error"; message: string } | null;

const numberFormat = new Intl.NumberFormat("fr-FR");
const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
}

function formatCount(value: number | null | undefined) {
  return typeof value === "number" ? numberFormat.format(value) : "—";
}

async function request<T>(url: string, init: RequestInit) {
  const response = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init.headers ?? {}) } });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok && !(data as { results?: unknown }).results) throw new Error(data.error ?? `Erreur ${response.status}`);
  return data;
}

function status(account: AdminSocialAccount) {
  if (!account.url && !account.canStats && !account.canPublish) return { label: "Non configuré", tone: "idle" as const };
  if (account.canPublish) return { label: "Connecté · publication", tone: "ok" as const };
  if (account.canStats) return { label: "Connecté · statistiques", tone: "ok" as const };
  return { label: "Lien seul", tone: "partial" as const };
}

export function SocialAccountsManager({ initial, loadError }: { initial: AdminSocialData; loadError?: string }) {
  const [accounts, setAccounts] = useState(initial.accounts);
  const [posts, setPosts] = useState(initial.posts);
  const [drafts, setDrafts] = useState<Record<string, string>>(() => Object.fromEntries(initial.accounts.map((account) => [account.platform, account.url ?? ""])));
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(loadError ? { tone: "error", message: loadError } : null);
  const [articleSlug, setArticleSlug] = useState(initial.articles[0]?.slug ?? "");
  const [targets, setTargets] = useState<string[]>([]);
  const [force, setForce] = useState(false);

  const publishable = accounts.filter((account) => account.canPublish && account.enabled);
  const totals = useMemo(() => {
    const week = Date.now() - 7 * 86_400_000;
    return {
      followers: accounts.reduce((sum, account) => sum + (account.enabled && account.followers ? account.followers : 0), 0),
      linked: accounts.filter((account) => account.url && account.enabled).length,
      connected: accounts.filter((account) => account.canStats || account.canPublish).length,
      auto: accounts.filter((account) => account.autoPublish && account.enabled).length,
      sentWeek: posts.filter((post) => post.status === "sent" && Date.parse(post.updatedAt) >= week).length,
    };
  }, [accounts, posts]);

  function replaceAccount(next: AdminSocialAccount) {
    setAccounts((items) => items.map((item) => (item.platform === next.platform ? next : item)));
  }

  async function reload() {
    const data = await request<AdminSocialData>("/api/admin/social", { method: "GET" });
    setAccounts(data.accounts);
    setPosts(data.posts);
  }

  async function save(account: AdminSocialAccount, patch: { url?: string; enabled?: boolean; autoPublish?: boolean }) {
    setBusy(`save:${account.platform}`);
    setFeedback(null);
    try {
      const data = await request<{ account: AdminSocialAccount }>(`/api/admin/social/accounts/${account.platform}`, { method: "PUT", body: JSON.stringify(patch) });
      replaceAccount(data.account);
      setDrafts((current) => ({ ...current, [account.platform]: data.account.url ?? "" }));
      const message =
        patch.url !== undefined ? (patch.url ? `${account.label} : adresse enregistrée, l'icône apparaît sur le site.` : `${account.label} : adresse retirée du site.`)
        : patch.enabled !== undefined ? `${account.label} : ${patch.enabled ? "affiché" : "masqué"} sur le site.`
        : `${account.label} : publication automatique ${patch.autoPublish ? "activée pour les prochains articles" : "désactivée"}.`;
      setFeedback({ tone: "success", message });
    } catch (error) {
      setFeedback({ tone: "error", message: error instanceof Error ? error.message : "Enregistrement impossible." });
    } finally {
      setBusy(null);
    }
  }

  async function refresh(platform?: string) {
    setBusy(platform ? `refresh:${platform}` : "refresh");
    setFeedback(null);
    try {
      const data = await request<{ results: Array<{ platform: string; ok: boolean; error?: string }> }>("/api/admin/social/refresh", { method: "POST", body: JSON.stringify(platform ? { platform } : {}) });
      await reload();
      const failed = data.results.filter((result) => !result.ok);
      if (!data.results.length) setFeedback({ tone: "error", message: "Aucun réseau connecté : ajoutez d'abord les clés d'accès (voir « Connexion » sous chaque réseau)." });
      else if (failed.length) setFeedback({ tone: "error", message: `Statistiques à jour, sauf : ${failed.map((result) => `${labelOf(result.platform)} (${result.error})`).join(" ; ")}` });
      else setFeedback({ tone: "success", message: `Statistiques mises à jour (${data.results.length} réseau${data.results.length > 1 ? "x" : ""}).` });
    } catch (error) {
      setFeedback({ tone: "error", message: error instanceof Error ? error.message : "Actualisation impossible." });
    } finally {
      setBusy(null);
    }
  }

  async function publishNow() {
    if (!articleSlug || !targets.length) return;
    setBusy("publish");
    setFeedback(null);
    try {
      const data = await request<{ results: Array<{ platform: string; ok: boolean; skipped?: boolean; error?: string }> }>("/api/admin/social/publish", { method: "POST", body: JSON.stringify({ slug: articleSlug, platforms: targets, force }) });
      await reload();
      const ok = data.results.filter((result) => result.ok).map((result) => labelOf(result.platform));
      const skipped = data.results.filter((result) => result.skipped).map((result) => labelOf(result.platform));
      const failed = data.results.filter((result) => !result.ok && !result.skipped);
      const parts = [
        ok.length ? `Publié sur ${ok.join(", ")}.` : "",
        skipped.length ? `Déjà publié sur ${skipped.join(", ")} (cochez « Republier » pour recommencer).` : "",
        failed.length ? `Échec : ${failed.map((result) => `${labelOf(result.platform)} (${result.error})`).join(" ; ")}` : "",
      ].filter(Boolean);
      setFeedback({ tone: failed.length || !ok.length ? "error" : "success", message: parts.join(" ") });
    } catch (error) {
      setFeedback({ tone: "error", message: error instanceof Error ? error.message : "Publication impossible." });
    } finally {
      setBusy(null);
    }
  }

  function labelOf(platform: string) {
    return accounts.find((account) => account.platform === platform)?.label ?? platform;
  }

  return (
    <div className="social-admin">
      <section className="social-admin__summary" aria-label="Vue d'ensemble">
        <div><strong>{numberFormat.format(totals.followers)}</strong><span>abonnés au total</span></div>
        <div><strong>{totals.linked}</strong><span>comptes affichés sur le site</span></div>
        <div><strong>{totals.connected}</strong><span>réseaux connectés</span></div>
        <div><strong>{totals.auto}</strong><span>en publication automatique</span></div>
        <div><strong>{totals.sentWeek}</strong><span>publications en 7 jours</span></div>
        <button type="button" className="social-admin__button" onClick={() => refresh()} disabled={busy !== null}>
          {busy === "refresh" ? <Loader2 className="spin" aria-hidden /> : <RefreshCw aria-hidden />} Actualiser les statistiques
        </button>
      </section>

      {feedback ? (
        <p role="status" className={`social-admin__feedback social-admin__feedback--${feedback.tone}`}>
          {feedback.tone === "success" ? <CheckCircle2 aria-hidden /> : <AlertTriangle aria-hidden />} {feedback.message}
        </p>
      ) : null}

      <section className="social-admin__grid" aria-label="Comptes">
        {accounts.map((account) => {
          const state = status(account);
          const draft = drafts[account.platform] ?? "";
          const dirty = draft.trim() !== (account.url ?? "");
          return (
            <article key={account.platform} className={`social-admin__card${account.enabled ? "" : " social-admin__card--hidden"}`}>
              <header>
                <span className={`social-admin__logo social-admin__logo--${account.platform}`}><SocialIcon platform={account.platform} /></span>
                <div>
                  <h2>{account.label}</h2>
                  <p>{account.profileName ?? (account.url ? account.url.replace(/^https:\/\/(www\.)?/, "") : "Aucun compte enregistré")}</p>
                </div>
                <span className={`social-admin__chip social-admin__chip--${state.tone}`}>{state.label}</span>
              </header>

              <dl className="social-admin__stats">
                <div><dt>Abonnés</dt><dd>{formatCount(account.followers)}</dd></div>
                <div><dt>Publications</dt><dd>{formatCount(account.postsCount)}</dd></div>
                <div><dt>Mis à jour</dt><dd>{formatDate(account.statsUpdatedAt)}</dd></div>
              </dl>
              {account.statsError ? <p className="social-admin__error"><AlertTriangle aria-hidden /> {account.statsError}</p> : null}

              <form
                className="social-admin__url"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (dirty) save(account, { url: draft.trim() });
                }}
              >
                <label htmlFor={`url-${account.platform}`}>Adresse du compte</label>
                <div>
                  <input
                    id={`url-${account.platform}`}
                    type="url"
                    inputMode="url"
                    placeholder={`https://… (profil ${account.label})`}
                    value={draft}
                    onChange={(event) => setDrafts((current) => ({ ...current, [account.platform]: event.target.value }))}
                  />
                  <button type="submit" className="social-admin__button social-admin__button--small" disabled={!dirty || busy !== null}>
                    {busy === `save:${account.platform}` ? <Loader2 className="spin" aria-hidden /> : null} Enregistrer
                  </button>
                </div>
                {account.url ? <a href={account.url} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden /> Ouvrir le compte</a> : null}
              </form>

              <div className="social-admin__toggles">
                <label>
                  <input type="checkbox" checked={account.enabled} disabled={busy !== null} onChange={(event) => save(account, { enabled: event.target.checked })} />
                  Afficher sur le site
                </label>
                {account.publishSupported ? (
                  <label title={account.canPublish ? undefined : "Connectez d'abord le réseau (voir « Connexion »)."}>
                    <input type="checkbox" checked={account.autoPublish} disabled={busy !== null || (!account.canPublish && !account.autoPublish)} onChange={(event) => save(account, { autoPublish: event.target.checked })} />
                    Publier automatiquement les nouveaux articles
                  </label>
                ) : account.studio ? (
                  <p className="social-admin__note">Publication gérée par le <a href={STUDIO_URL} target="_blank" rel="noopener noreferrer">Studio Bobo News</a> (carrousels, stories, fil X), pour éviter les doublons.</p>
                ) : (
                  <p className="social-admin__note">Pas de publication automatique possible : utilisez l’espace Diffusion.</p>
                )}
              </div>

              {account.recentPosts.length ? (
                <details className="social-admin__recent">
                  <summary>Dernières publications ({account.recentPosts.length})</summary>
                  <ul>
                    {account.recentPosts.map((post, index) => (
                      <li key={`${post.url ?? index}`}>
                        <span>{formatDate(post.publishedAt)}{typeof post.likes === "number" ? ` · ${formatCount(post.likes)} j’aime` : ""}{typeof post.comments === "number" ? ` · ${formatCount(post.comments)} commentaires` : ""}</span>
                        {post.url ? <a href={post.url} target="_blank" rel="noopener noreferrer">{post.text || "Voir la publication"}</a> : <p>{post.text}</p>}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}

              <details className="social-admin__setup">
                <summary><KeyRound aria-hidden /> {!account.secrets.length ? "Mode d’emploi" : account.missing.length ? `Connexion (${account.missing.length} clé${account.missing.length > 1 ? "s" : ""} manquante${account.missing.length > 1 ? "s" : ""})` : "Connexion (complète)"}</summary>
                <p>{account.setup}</p>
                {account.secrets.length ? (
                  <>
                    <ul>
                      {account.secrets.map((name) => (
                        <li key={name}><code>{name}</code> {account.missing.includes(name) ? <em>à ajouter</em> : <strong>présent</strong>}</li>
                      ))}
                    </ul>
                    <p className="social-admin__note">Les clés s’enregistrent comme secrets du Worker, depuis le dossier <code>apps/worker</code> : <code>npx wrangler secret put {account.missing[0] ?? account.secrets[0]}</code> (ou tableau de bord Cloudflare › Workers › bobonews-automation › Settings › Variables and Secrets). Elles ne passent jamais par l’administration.</p>
                  </>
                ) : null}
                {account.canStats ? (
                  <button type="button" className="social-admin__link" onClick={() => refresh(account.platform)} disabled={busy !== null}>
                    {busy === `refresh:${account.platform}` ? <Loader2 className="spin" aria-hidden /> : <RefreshCw aria-hidden />} Tester la connexion
                  </button>
                ) : null}
              </details>
            </article>
          );
        })}
      </section>

      <section className="social-admin__panel" aria-labelledby="publish-now">
        <h2 id="publish-now"><Send aria-hidden /> Publier un article maintenant</h2>
        {publishable.length ? (
          initial.articles.length ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                publishNow();
              }}
            >
              <label htmlFor="publish-article">Article</label>
              <select id="publish-article" value={articleSlug} onChange={(event) => setArticleSlug(event.target.value)}>
                {initial.articles.map((article) => (
                  <option key={article.slug} value={article.slug}>{formatDate(article.publishedAt)} · {article.title}</option>
                ))}
              </select>
              <fieldset>
                <legend>Réseaux</legend>
                {publishable.map((account) => (
                  <label key={account.platform}>
                    <input
                      type="checkbox"
                      checked={targets.includes(account.platform)}
                      onChange={(event) => setTargets((current) => (event.target.checked ? [...current, account.platform] : current.filter((value) => value !== account.platform)))}
                    />
                    <SocialIcon platform={account.platform} /> {account.label}
                  </label>
                ))}
              </fieldset>
              <label className="social-admin__force">
                <input type="checkbox" checked={force} onChange={(event) => setForce(event.target.checked)} /> Republier même si l’article a déjà été publié sur ce réseau
              </label>
              <button type="submit" className="social-admin__button" disabled={busy !== null || !articleSlug || !targets.length}>
                {busy === "publish" ? <Loader2 className="spin" aria-hidden /> : <Send aria-hidden />} Publier
              </button>
            </form>
          ) : (
            <p className="social-admin__note">Aucun article publié pour l’instant.</p>
          )
        ) : (
          <p className="social-admin__note">Aucun réseau n’est encore connecté pour publier. Ouvrez « Connexion » sous Threads, LinkedIn, Bluesky ou Telegram pour savoir quelles clés ajouter. Facebook, Instagram, TikTok et X sont publiés par le <a href={STUDIO_URL} target="_blank" rel="noopener noreferrer">Studio Bobo News</a>. En attendant, l’espace <Link href="/admin/diffusion">Diffusion</Link> fournit les textes et visuels à copier.</p>
        )}
      </section>

      <section className="social-admin__panel" aria-labelledby="social-log">
        <h2 id="social-log"><Link2 aria-hidden /> Journal des publications</h2>
        {posts.length ? <PostsTable posts={posts} labelOf={labelOf} /> : <p className="social-admin__note">Aucune publication pour l’instant. Les envois automatiques ont lieu chaque heure (à h20) pour les articles parus depuis l’activation.</p>}
      </section>
    </div>
  );
}

function PostsTable({ posts, labelOf }: { posts: AdminSocialPost[]; labelOf: (platform: string) => string }) {
  return (
    <div className="social-admin__table">
      <table>
        <thead>
          <tr><th scope="col">Date</th><th scope="col">Réseau</th><th scope="col">Article</th><th scope="col">État</th></tr>
        </thead>
        <tbody>
          {posts.map((post) => (
            <tr key={post.id}>
              <td>{formatDate(post.updatedAt)}</td>
              <td><span className="social-admin__network"><SocialIcon platform={post.platform} /> {labelOf(post.platform)}</span></td>
              <td><a href={`/articles/${encodeURIComponent(post.slug)}`} target="_blank" rel="noopener noreferrer">{post.title}</a></td>
              <td>
                {post.status === "sent" ? (
                  <span className="social-admin__chip social-admin__chip--ok">{post.url ? <a href={post.url} target="_blank" rel="noopener noreferrer">Publié</a> : "Publié"}{post.trigger === "auto" ? " · auto" : ""}</span>
                ) : post.status === "pending" ? (
                  <span className="social-admin__chip social-admin__chip--partial">En cours</span>
                ) : (
                  <span className="social-admin__chip social-admin__chip--error" title={post.error ?? undefined}>Échec ({post.attempts}×)</span>
                )}
                {post.status === "failed" && post.error ? <small>{post.error}</small> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
