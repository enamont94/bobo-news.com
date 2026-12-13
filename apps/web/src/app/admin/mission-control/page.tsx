import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/admin-session";
import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { adminMetadata } from "@/lib/admin-pages";
import { callWorkerAdmin } from "@/lib/worker-admin";

export const dynamic = "force-dynamic";
export const metadata = adminMetadata("/admin/mission-control");

type Feature = { key: string; label: string; rowsRead: number; calls: number; budget: number; overBudget: boolean };
type CacheStats = { counts: Record<string, number>; hits: number; misses: number; hitRate: number | null; avoidedRequests: number };
type Check = { label: string; url: string; status: number; ms: number; cache?: string | null };
type Run = { cron?:string; details?:string; id?: string; status?: string; started_at?: string; articles_published?: number; error?: string | null };
type MissionControl = {
  editorial?: { published: number | null; target: number; lastPublication?: string; lastCollection?: string; ceiling: number; aiLimit: number; aiUsage?: {used:number}; deadLetters?: number | null; funnel?: { queryError?:string; blocked:number; clusters:number; blockers:Array<{label:string;count:number}> } };
  ok: boolean;
  error?: string;
  generatedAt: string;
  cached: boolean;
  metricsUpdatedAt: string | null;
  outageSimulation: boolean;
  d1: {
    worker: { day: string; rowsRead: number; level: string; projection: number; thresholds: Record<string, number> };
    features: Feature[];
    featuresYesterday: Feature[];
    yesterdayRowsRead: number;
    cloudflare: null | {
      days?: Array<{ day: string; rowsRead: number; rowsWritten: number }>;
      today?: { rowsRead: number };
      projection?: number;
      featuresToday?: { total: number; features: Array<{ feature: string; rowsRead: number; calls: number }> };
      featuresYesterday?: { total: number; features: Array<{ feature: string; rowsRead: number; calls: number }> };
    };
  };
  cache: { today: CacheStats; yesterday: CacheStats };
  r2: null | { month: { classA: number; classB: number; days: number }; projection30: { classA: number; classB: number }; storage: Record<string, { objects: number; gb: number }>; limits: { classA: number; classB: number; gb: number } };
  workers: null | { days: Array<{ day: string; requests: number; errors: number }>; limit: number };
  resilience: { state: Record<string, string>; lastSync: string; searchIndex: null | { segments: string[]; entries: number; complete: boolean; updatedAt: string } };
  availability: null | { checkedAt: string; ok: number; total: number; checks: Check[] };
  deployments: null | { actions?: { runs: number; minutes: number; projection30: number; limit: number }; lastDeploy: null | { at: string; sha: string; conclusion: string | null; status: string; url: string }; recent: Array<{ name: string; at: string; sha: string; conclusion: string | null; status: string }> };
  latestArticles: Array<{ title: string; slug: string; category: string; publishedAt: string; imageKind?: string; imageCredit?: string }>;
  pipeline: { runs: Run[]; errors: Run[]; today: PipelineStats; yesterday: PipelineStats; pending: Record<string, number>; pendingTotal: number };
  crons: Array<{ next?:string; cron: string; label: string; lastRunAt: string | null; ageMinutes: number | null; level: string | null; outcome: string | null; healthy: boolean }>;
  mode: { label: string; budgetLevel: string; degraded: boolean };
};
type PipelineStats = { collected: number; published: number; runFailures: number; images: { total: number; photo: number; editorial: number; failed: number; photoRate: number | null; successRate: number | null } };

const nf = new Intl.NumberFormat("fr-FR");
const n = (value: number | null | undefined) => (value === null || value === undefined ? "—" : nf.format(value));
const pct = (value: number, of: number) => `${((100 * value) / Math.max(of, 1)).toFixed(1)} %`;
const when = (value?: string | null) => (value ? new Date(value.endsWith("Z") || value.includes("+") ? value : `${value.replace(" ", "T")}Z`).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }) : "—");

const LEVEL_LABEL: Record<string, string> = { ok: "Normal", watch: "Surveillance (50 %)", warn: "Avertissement", economy: "Économie", suspend: "Non essentiel suspendu", protect: "Protection renforcée", critical: "Réserve critique" };
const LEVEL_TONE: Record<string, string> = { ok: "bg-emerald-100 text-emerald-800", watch: "bg-yellow-50 text-yellow-800", warn: "bg-amber-100 text-amber-800", economy: "bg-amber-100 text-amber-900", suspend: "bg-orange-100 text-orange-900", protect: "bg-red-100 text-red-800", critical: "bg-red-200 text-red-900" };

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-neutral-200 bg-white p-4 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-neutral-500">{label}</div>
      <div className="text-xl font-semibold tabular-nums text-neutral-950">{value}</div>
      {hint ? <div className="text-xs text-neutral-500">{hint}</div> : null}
    </div>
  );
}

function Meter({ value, max, marks }: { value: number; max: number; marks: number[] }) {
  const width = Math.min(100, (100 * value) / max);
  return (
    <div className="relative mt-2 h-2 rounded bg-neutral-100" aria-hidden>
      <div className={`h-2 rounded ${value >= marks[1] ? "bg-red-500" : value >= marks[0] ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${width}%` }} />
      {marks.map((mark) => <div key={mark} className="absolute top-[-3px] h-[14px] w-px bg-neutral-400" style={{ left: `${(100 * mark) / max}%` }} />)}
    </div>
  );
}

const commands = [
  ["collect","Collecter et regrouper"], ["write","Relancer la rédaction"], ["retry","Reprendre les échecs admissibles"],
  ["publish","Relancer la publication"], ["sync","Synchroniser les caches"], ["all","Relancer le pipeline"],
];

async function submitCommand(form: FormData) {
  "use server";
  const password = process.env.ADMIN_PASSWORD;
  if (!password || !await verifyAdminSessionToken((await cookies()).get(ADMIN_SESSION_COOKIE)?.value, password)) throw Error("Session administrateur requise");
  const action = String(form.get("action"));
  if (!commands.some(([value]) => value === action)) throw Error("Commande invalide");
  const result = await callWorkerAdmin<{queued:boolean}>("/admin/editorial-run?action="+action,{method:"POST"});
  redirect("/admin/mission-control?refresh=1&command="+(result.status===202 && result.data.queued ? "queued":"unknown"));
}

export default async function MissionControlPage({ searchParams }: { searchParams: Promise<{ refresh?: string; command?: string }> }) {
  const { refresh, command } = await searchParams;
  const response = await callWorkerAdmin<MissionControl>(`/admin/mission-control${refresh === "1" ? "?refresh=1" : ""}`);
  const data = response.data;
  const action = <Link href="/admin/mission-control?refresh=1" className="rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium hover:bg-neutral-50">Actualiser</Link>;

  if (!response.ok || !data?.ok) {
    return (
      <>
        <AdminHeader title="Mission Control" description="Santé de la production : consommation, cache, copies de secours, disponibilité." action={action} />
        <p className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">Données indisponibles ({response.status}) : {data?.error ?? "réponse invalide"}.</p>
      </>
    );
  }

  const worker = data.d1.worker;
  const cf = data.d1.cloudflare;
  const cfToday = cf?.today?.rowsRead ?? null;
  const cfYesterday = cf?.days?.at(-2)?.rowsRead ?? null;
  const cache = data.cache.today;
  const state = data.resilience.state;
  const search = data.resilience.searchIndex;
  const lastDeploy = data.deployments?.lastDeploy;
  const maxScale = worker.thresholds.limit;

  return (
    <div className="space-y-5">
      <AdminHeader
        title="Mission Control"
        description={`Généré ${when(data.generatedAt)}${data.cached ? " (cache 60 s)" : ""} · mesures Cloudflare ${when(data.metricsUpdatedAt)} (toutes les 2 h).`}
        action={action}
      />
      <p className={`rounded-md border p-3 text-sm ${data.mode.degraded ? "border-amber-300 bg-amber-50 text-amber-900" : data.mode.budgetLevel === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
        Mode de fonctionnement : <strong>{data.mode.label}</strong>{data.mode.degraded ? " — le site est servi par les copies de secours R2." : ""}
      </p>

      <Card title="Pilotage du journal">
        <p>La rédaction et la publication passent par le même créneau éditorial avec relecture obligatoire.</p>
        <form action={submitCommand} className="mt-3 flex flex-wrap gap-2">
          {commands.map(([value,label])=><button type="submit" className="rounded border px-3 py-2 text-sm" name="action" value={value} key={value}>{label}</button>)}
        </form>
        {command && <p role="status">{command==="queued" ? "Demande mise en file. Actualisez le relevé pour contrôler son exécution." : "Réception non confirmée. Vérifiez la file avant toute relance."}</p>}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Publication automatique (aujourd’hui)">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Sujets collectés" value={n(data.pipeline.today.collected)} hint={`hier : ${n(data.pipeline.yesterday.collected)}`} />
            <Stat label="Publiés à Paris" value={data.editorial?.published ?? "—"} hint={`Objectif quotidien · ${data.editorial?.target ?? "—"}`} />
            <Stat label="Dernière publication" value={when(data.editorial?.lastPublication)} />
            <Stat label="Dernière collecte terminée" value={when(data.editorial?.lastCollection)} />
            <Stat label="Échecs en attente" value={data.editorial?.deadLetters ?? "—"} />
            <Stat label="Neurones IA" value={data.editorial?.aiUsage ? n(Math.round(data.editorial.aiUsage.used)) : "—"} hint={`Plafond · ${data.editorial?.aiLimit ?? "—"}`} />
            <Stat label="Bloqués sur 24 h" value={data.editorial?.funnel?.queryError ? "Indisponible" : data.editorial?.funnel?.blocked ?? "—"} hint={data.editorial?.funnel?.blockers.map(x=>x.label+" ("+x.count+")").join(" · ")} />
            <Stat label="En attente (3 j)" value={n(data.pipeline.pendingTotal)} hint={Object.entries(data.pipeline.pending).map(([k, v]) => `${k} ${v}`).join(" · ") || "—"} />
            <Stat label="Exécutions en échec" value={n(data.pipeline.today.runFailures)} hint={`hier : ${n(data.pipeline.yesterday.runFailures)}`} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <Stat label="Images traitées" value={n(data.pipeline.today.images.total)} />
            <Stat label="Vraie photo" value={data.pipeline.today.images.photoRate === null ? "—" : `${data.pipeline.today.images.photoRate} %`} hint={`${n(data.pipeline.today.images.photo)} photo(s) · ${n(data.pipeline.today.images.editorial)} illustration(s)`} />
            <Stat label="Réussite image" value={data.pipeline.today.images.successRate === null ? "—" : `${data.pipeline.today.images.successRate} %`} hint={`${n(data.pipeline.today.images.failed)} échec(s)`} />
          </div>
        </Card>
        <Card title="Tâches CRON">
          <ul className="space-y-1 text-sm">
            {data.crons.map((cron) => (
              <li key={cron.cron} className="flex justify-between gap-3">
                <span><span className={`mr-2 inline-block h-2 w-2 rounded-full ${cron.healthy ? "bg-emerald-500" : "bg-red-500"}`} />{cron.label} · prochain passage prévu {when(cron.next)}</span>
                <span className="text-xs text-neutral-500">{cron.lastRunAt ? `${when(cron.lastRunAt)} (il y a ${cron.ageMinutes} min) · ${cron.outcome}` : cron.cron === "20 * * * *" ? "désactivé" : "aucun passage enregistré"}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Consommation D1 aujourd’hui">
          <div className="flex items-center gap-2">
            <span className={`rounded px-2 py-0.5 text-xs font-medium ${LEVEL_TONE[worker.level] ?? ""}`}>{LEVEL_LABEL[worker.level] ?? worker.level}</span>
            <span className="text-xs text-neutral-500">plafond éditorial · {data.editorial?.ceiling ? n(data.editorial.ceiling) : "—"} lignes/jour</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Stat label="Mesure Cloudflare (réelle)" value={n(cfToday)} hint={cf?.projection ? `projection 24 h : ${n(cf.projection)}` : "en attente du relevé"} />
            <Stat label="Compteur du Worker" value={n(worker.rowsRead)} hint={`projection 24 h : ${n(worker.projection)}`} />
          </div>
          <Meter value={Math.max(cfToday ?? 0, worker.rowsRead)} max={maxScale} marks={[worker.thresholds.watch, worker.thresholds.warn, worker.thresholds.economy, worker.thresholds.budget].filter(Boolean)} />
          <p className="mt-2 text-xs text-neutral-500">Seuils internes · alerte à {n(worker.thresholds.watch)} lectures, économie à {n(worker.thresholds.economy)}, réserve de publication à {n(worker.thresholds.protect)}. Le plafond du Worker ne représente pas le quota du compte.</p>
          <p className="mt-1 text-xs text-neutral-500">Hier : {n(cfYesterday)} (Cloudflare) · {n(data.d1.yesterdayRowsRead)} (Worker).</p>
        </Card>

        <Card title="Cache public">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Taux de HIT" value={cache.hitRate === null ? "—" : `${cache.hitRate} %`} hint={`${n(cache.hits)} HIT · ${n(cache.misses)} MISS`} />
            <Stat label="Requêtes D1 évitées" value={n(cache.avoidedRequests)} hint={`hier : ${n(data.cache.yesterday.avoidedRequests)}`} />
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 text-xs text-neutral-600">
            {Object.entries(cache.counts).sort((a, b) => b[1] - a[1]).map(([kind, count]) => <li key={kind} className="flex justify-between"><span>{kind}</span><span className="tabular-nums">{n(count)}</span></li>)}
          </ul>
        </Card>

        <Card title="Copies de secours et recherche">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Migration des anciens articles" value={state.migration_done === "1" ? "Terminée" : "En cours"} hint={`${n(Number(state.migrated_total ?? 0))} copies créées`} />
            <Stat label="Index de recherche" value={search ? `${n(search.entries)} articles` : "—"} hint={search ? `${search.segments.length} segments · ${search.complete ? "complet" : "en construction"}` : "pas encore construit"} />
          </div>
          <p className="mt-3 text-xs text-neutral-500">Dernière synchronisation : {when(data.resilience.lastSync)}.</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Lignes D1 lues par fonctionnalité (compteur du Worker)">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-neutral-500"><th className="py-1">Fonctionnalité</th><th className="text-right">Lues</th><th className="text-right">Appels</th><th className="text-right">Budget</th></tr></thead>
            <tbody>
              {data.d1.features.map((feature) => (
                <tr key={feature.key} className="border-t border-neutral-100">
                  <td className="py-1">{feature.label}</td>
                  <td className={`text-right tabular-nums ${feature.overBudget ? "font-semibold text-red-700" : ""}`}>{n(feature.rowsRead)}</td>
                  <td className="text-right tabular-nums text-neutral-500">{n(feature.calls)}</td>
                  <td className="text-right tabular-nums text-neutral-500">{pct(feature.rowsRead, feature.budget)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Mesure Cloudflare par fonctionnalité (aujourd’hui)">
          {cf?.featuresToday ? (
            <table className="w-full text-sm">
              <tbody>
                {cf.featuresToday.features.map((feature) => (
                  <tr key={feature.feature} className="border-t border-neutral-100"><td className="py-1">{feature.feature}</td><td className="text-right tabular-nums">{n(feature.rowsRead)}</td><td className="text-right tabular-nums text-neutral-500">{pct(feature.rowsRead, cf.featuresToday!.total)}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="text-sm text-neutral-500">En attente du prochain relevé.</p>}
          {cf?.days ? (
            <div className="mt-3 text-xs text-neutral-600">
              {cf.days.slice(-7).map((day) => <div key={day.day} className="flex justify-between"><span>{day.day}</span><span className="tabular-nums">{n(day.rowsRead)} lues · {n(day.rowsWritten)} écrites</span></div>)}
            </div>
          ) : null}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="R2 · consommation">
          {data.r2 ? (
            <div className="space-y-2 text-sm">
              <div>Classe A : {n(data.r2.month.classA)} ({pct(data.r2.month.classA, data.r2.limits.classA)} de 1 M/mois) · projection {n(data.r2.projection30.classA)}</div>
              <div>Classe B : {n(data.r2.month.classB)} ({pct(data.r2.month.classB, data.r2.limits.classB)} de 10 M/mois) · projection {n(data.r2.projection30.classB)}</div>
              {Object.entries(data.r2.storage).map(([bucket, info]) => <div key={bucket} className="text-xs text-neutral-600">{bucket} : {n(info.objects)} objets, {info.gb.toFixed(2)} Go</div>)}
            </div>
          ) : <p className="text-sm text-neutral-500">En attente du relevé.</p>}
        </Card>
        <Card title="Workers · Vercel">
          {data.workers ? (
            <div className="space-y-1 text-sm">
              {data.workers.days.map((day) => <div key={day.day} className="flex justify-between"><span>{day.day}</span><span className="tabular-nums">{n(day.requests)} ({pct(day.requests, data.workers!.limit)}) · {n(day.errors)} erreurs</span></div>)}
            </div>
          ) : <p className="text-sm text-neutral-500">En attente du relevé.</p>}
          <p className="mt-2 text-xs text-neutral-500">Vercel : non mesuré automatiquement (aucun jeton d’API Vercel configuré) ; à consulter dans le tableau de bord Vercel.</p>
        </Card>
        <Card title="Déploiements">
          {lastDeploy ? (
            <div className="text-sm">
              {data.deployments!.actions ? <div className="mb-2">GitHub Actions : ≈ {n(data.deployments!.actions.minutes)} min ce mois ({n(data.deployments!.actions.runs)} runs) · projection {n(data.deployments!.actions.projection30)} / {n(data.deployments!.actions.limit)} min</div> : null}
              <div>Dernier déploiement du Worker : <a className="underline" href={lastDeploy.url}>{lastDeploy.sha}</a> — <strong>{lastDeploy.conclusion ?? lastDeploy.status}</strong> ({when(lastDeploy.at)})</div>
              <ul className="mt-2 space-y-0.5 text-xs text-neutral-600">
                {data.deployments!.recent.slice(0, 6).map((run) => <li key={`${run.name}-${run.at}`}>{when(run.at)} · {run.name} · {run.conclusion ?? run.status}</li>)}
              </ul>
            </div>
          ) : <p className="text-sm text-neutral-500">En attente du relevé.</p>}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Disponibilité du site">
          {data.availability ? (
            <>
              <p className="text-sm"><strong>{data.availability.ok}/{data.availability.total}</strong> pages et API en 200 ({when(data.availability.checkedAt)})</p>
              <ul className="mt-2 space-y-0.5 text-xs">
                {data.availability.checks.map((check) => <li key={check.url} className={check.status === 200 ? "text-neutral-600" : "font-semibold text-red-700"}>{check.status} · {check.ms} ms · {check.label}{check.cache ? ` · ${check.cache}` : ""}</li>)}
              </ul>
            </>
          ) : <p className="text-sm text-neutral-500">En attente du relevé.</p>}
        </Card>
        <Card title="Derniers articles publiés">
          <ul className="space-y-1 text-sm">
            {data.latestArticles.map((article) => (
              <li key={article.slug} className="flex justify-between gap-3">
                <a className="truncate hover:underline" href={`/articles/${article.slug}`}>{article.title}</a>
                <span className="shrink-0 text-xs text-neutral-500">{article.category} · {when(article.publishedAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Pipeline éditorial (dernières exécutions)">
        <ul className="space-y-1 text-sm">
          {data.pipeline.runs.map((run) => (
            <li key={run.id ?? run.started_at} className={run.status === "failed" ? "text-red-700" : "text-neutral-700"}>
              {when(run.started_at)} · {data.crons.find(c=>c.cron===run.cron)?.label ?? run.cron} · {run.status} · {n(run.articles_published ?? 0)} publié(s){run.error ? ` · ${run.error}` : ""}
              {run.details && <details><summary>Décision et blocages</summary><p className="whitespace-pre-wrap break-words">{run.details}</p></details>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
