import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { AdminHeader } from "@/components/admin/admin-header";
import { ReplayTourButton } from "@/components/onboarding/replay-tour-button";
import { callWorkerAdmin } from "@/lib/worker-admin";
import { getLiveSocialAccounts } from "@/services/social.service";
import { adminMetadata } from "@/lib/admin-pages";

export const dynamic = "force-dynamic";
export const metadata = adminMetadata("/admin/guide");

type Step = { done: boolean; title: string; text: string; href: string; action: string };

/** Premiers pas : chaque étape se coche toute seule d'après les données réelles du site. */
async function getChecklist(): Promise<Step[]> {
  const [writers, submissions, podcasts, insights, socialAccounts] = await Promise.all([
    callWorkerAdmin<{ writers?: unknown[] }>("/writers"),
    callWorkerAdmin<{ submissions?: Array<{ status: string }> }>("/writer-submissions"),
    callWorkerAdmin<{ episodes?: Array<{ status: string }> }>("/admin/podcast-episodes"),
    callWorkerAdmin<{ report?: unknown; history?: unknown[] }>("/admin/insights/latest"),
    getLiveSocialAccounts(),
  ]);
  return [
    {
      done: (writers.data.writers?.length ?? 0) > 0,
      title: "Créer le compte d’un rédacteur",
      text: "Nom, e-mail et mot de passe : copiez ensuite les accès et envoyez-les au rédacteur.",
      href: "/admin/redacteurs",
      action: "Créer un compte",
    },
    {
      done: (submissions.data.submissions ?? []).some((item) => item.status === "published"),
      title: "Relire et publier un article de rédacteur",
      text: "Dans Rédaction, ouvrez un article « En relecture », lisez-le, puis Publier ou Demander des modifications.",
      href: "/admin/redaction",
      action: "Ouvrir la Rédaction",
    },
    {
      done: (podcasts.data.episodes ?? []).some((item) => item.status === "published"),
      title: "Publier un premier épisode de podcast",
      text: "Titre, couverture, puis un fichier audio ou un lien (YouTube, Spotify, Deezer…). Cliquez sur Publier.",
      href: "/admin/podcasts",
      action: "Ajouter un épisode",
    },
    {
      done: Boolean(insights.data.report),
      title: "Lancer une première analyse au Pilotage",
      text: "L’IA lit vos chiffres (visites, rubriques, rédacteurs) et propose des actions concrètes.",
      href: "/admin/pilotage",
      action: "Lancer l’analyse",
    },
    {
      done: (insights.data.history?.length ?? 0) > 0,
      title: "Répondre aux recommandations",
      text: "Pour chaque recommandation : Oui (elle s’applique tout de suite) ou Non. Les décisions sont gardées en historique.",
      href: "/admin/pilotage",
      action: "Voir les recommandations",
    },
    {
      done: socialAccounts.length > 0,
      title: "Relier les comptes réseaux sociaux",
      text: "Collez l’adresse de chaque compte officiel dans « Réseaux sociaux » : les icônes apparaissent en bas du site et des articles, et les statistiques remontent dans l’administration.",
      href: "/admin/reseaux",
      action: "Gérer les réseaux",
    },
  ];
}

const AREAS: Array<{ title: string; href: string; what: string; how: string[] }> = [
  {
    title: "Accueil",
    href: "/admin",
    what: "La vue d’ensemble : articles publiés, brouillons à relire, activité du jour.",
    how: ["Regardez-la chaque matin pour vérifier que les publications tournent."],
  },
  {
    title: "Pilotage",
    href: "/admin/pilotage",
    what: "Tous les chiffres clés, leur évolution, et l’analyse par l’IA.",
    how: [
      "Choisissez la période (7, 30 ou 90 jours).",
      "Cliquez sur « Lancer l’analyse » (moins d’une minute).",
      "Lisez « Si vous dites oui » sous chaque recommandation, puis répondez Oui ou Non.",
      "« Tout appliquer » accepte d’un coup toutes les actions automatiques.",
    ],
  },
  {
    title: "Éditorial",
    href: "/admin/editorial",
    what: "La rédaction automatique : brouillons prêts, textes à réécrire, nombre d’articles par rubrique.",
    how: ["« Rédiger un brouillon » lance un nouvel article dans une rubrique ; il n’est publié qu’après relecture."],
  },
  {
    title: "Articles",
    href: "/admin/articles",
    what: "Tous les articles du site.",
    how: [
      "Recherchez, filtrez, modifiez le texte ou la photo.",
      "Dans un article, le panneau « Partage et référencement » change le titre, la description et l’image affichés sur WhatsApp, Facebook, LinkedIn…",
      "Champs vides = valeurs générées automatiquement depuis l’article.",
    ],
  },
  {
    title: "Rédaction et Rédacteurs",
    href: "/admin/redacteurs",
    what: "Vos rédacteurs humains : leurs comptes, leurs articles, leurs statistiques.",
    how: [
      "Rédacteurs : créer un compte, donner un nouveau mot de passe, désactiver un accès.",
      "Rédaction : relire les articles envoyés, publier ou demander des modifications avec une note.",
      "Le rédacteur se connecte sur bobo-news.com/admin-login en choisissant « Rédacteur ».",
    ],
  },
  {
    title: "Podcasts",
    href: "/admin/podcasts",
    what: "Les épisodes affichés sur la page Podcasts du site.",
    how: [
      "Nouvel épisode → titre, description, couverture → fichier audio ou lien → Publier.",
      "Une date future programme la mise en ligne.",
      "Flèches ↑ ↓ pour changer l’ordre ; Dépublier retire l’épisode du site sans le supprimer.",
    ],
  },
  {
    title: "Diffusion",
    href: "/admin/diffusion",
    what: "Des textes prêts à copier pour chaque réseau social et des visuels aux bons formats (carré, story).",
    how: ["Copiez le texte, téléchargez le visuel, publiez sur le réseau."],
  },
  {
    title: "Médias, Publicités, Audience, Paramètres",
    href: "/admin/media",
    what: "Photos des articles, encarts publicitaires, visiteurs en direct et réglages de la publication automatique.",
    how: ["À consulter au besoin : ces pages fonctionnent sans intervention au quotidien."],
  },
];

const FAQ: Array<{ q: string; a: string }> = [
  { q: "Un article publié n’apparaît pas tout de suite sur le site ?", a: "Le site se met à jour en quelques minutes. Les podcasts et les réglages de partage, eux, sont en ligne immédiatement." },
  { q: "L’IA peut-elle modifier le site sans mon accord ?", a: "Non. Elle propose ; seul votre « Oui » applique une recommandation, et uniquement parmi trois actions sûres. Une recommandation ne peut pas être appliquée deux fois." },
  { q: "Une recommandation est en « Échec » ?", a: "L’action n’a pas pu se faire (par exemple, aucun sujet d’actualité disponible dans la rubrique). Le message explique pourquoi ; relancez une analyse plus tard." },
  { q: "Un rédacteur a oublié son mot de passe ?", a: "Page Rédacteurs → « Nouveau mot de passe » sur sa ligne, puis copiez les nouveaux accès et envoyez-les-lui." },
  { q: "Comment vérifier l’aperçu d’un lien partagé ?", a: "Dans le panneau « Partage et référencement » d’un article : l’aperçu s’affiche à droite, et deux boutons ouvrent les outils de test de Facebook et LinkedIn." },
  { q: "Les statistiques semblent basses ?", a: "Seuls les visiteurs qui acceptent la mesure d’audience sont comptés en détail ; les chiffres servent surtout à comparer les périodes et les rubriques entre elles." },
];

export default async function AdminGuidePage() {
  const steps = await getChecklist();
  const done = steps.filter((step) => step.done).length;

  return (
    <>
      <AdminHeader title="Guide" description="Vos premiers pas, le mode d’emploi de chaque espace et les réponses aux questions courantes." action={<ReplayTourButton />} />

      <section className="mb-8 rounded-xl border border-blue-100 bg-white p-4 sm:p-5" aria-labelledby="checklist-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="checklist-title" className="text-lg font-bold text-[#0b2f8a]">Premiers pas</h2>
            <p className="text-sm text-neutral-600">Les étapes se cochent toutes seules quand elles sont faites.</p>
          </div>
          <p className="text-sm font-semibold text-neutral-800">{done} / {steps.length} terminées</p>
        </div>
        <div className="mt-3 h-2 rounded-full bg-neutral-100" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Progression">
          <div className="h-2 rounded-full bg-blue-600" style={{ width: `${(done / steps.length) * 100}%` }} />
        </div>
        <ol className="mt-4 grid gap-2">
          {steps.map((step, index) => (
            <li key={step.title} className={`flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center ${step.done ? "border-emerald-100 bg-emerald-50/50" : "border-neutral-200"}`}>
              {step.done ? <CheckCircle2 aria-hidden="true" className="h-6 w-6 shrink-0 text-emerald-600" /> : <Circle aria-hidden="true" className="h-6 w-6 shrink-0 text-neutral-300" />}
              <div className="min-w-0 flex-1">
                <p className={`font-semibold ${step.done ? "text-emerald-800" : "text-neutral-950"}`}>{index + 1}. {step.title}{step.done ? <span className="sr-only"> (fait)</span> : null}</p>
                <p className="text-sm text-neutral-600">{step.text}</p>
              </div>
              {!step.done ? (
                <Link href={step.href} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#0b2f8a] px-3.5 text-sm font-semibold text-white hover:bg-blue-700">{step.action} <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="mb-8" aria-labelledby="areas-title">
        <h2 id="areas-title" className="mb-3 text-lg font-bold text-neutral-950">Mode d’emploi, espace par espace</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {AREAS.map((area) => (
            <article key={area.title} className="rounded-xl border border-neutral-200 bg-white p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-bold text-neutral-950">{area.title}</h3>
                <Link href={area.href} className="text-sm font-semibold text-blue-700 hover:underline">Ouvrir</Link>
              </div>
              <p className="mt-1 text-sm text-neutral-700">{area.what}</p>
              <ul className="mt-2 grid gap-1 text-sm text-neutral-600">
                {area.how.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />{item}</li>)}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section id="reseaux" className="mb-8 scroll-mt-20 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5" aria-labelledby="social-title">
        <h2 id="social-title" className="text-lg font-bold text-neutral-950">Réseaux sociaux</h2>
        <p className="mt-1 text-sm text-neutral-700">Tout se règle dans l’espace <Link className="font-semibold underline" href="/admin/reseaux">Réseaux sociaux</Link>, sans redéployer le site :</p>
        <ol className="mt-3 grid list-decimal gap-1.5 pl-5 text-sm text-neutral-700">
          <li><strong>Comptes</strong> : collez l’adresse complète de chaque compte (https://…) puis Enregistrer. Les icônes apparaissent en bas du site, dans le menu mobile, sur la page Contact et sous chaque article (délai de 5 minutes au plus).</li>
          <li><strong>Connexion</strong> : pour lire les statistiques et publier, chaque réseau demande une clé d’accès. Le mode d’emploi est affiché sous chaque réseau ; les clés s’enregistrent comme secrets du Worker, jamais dans l’administration.</li>
          <li><strong>Publication automatique</strong> : une fois le réseau connecté, cochez la case : chaque nouvel article y est publié dans l’heure.</li>
        </ol>
        <p className="mt-2 text-sm text-neutral-600">Un réseau sans adresse n’est pas affiché sur le site. Les anciennes variables Vercel NEXT_PUBLIC_*_URL restent lues en secours.</p>
      </section>

      <section aria-labelledby="faq-title">
        <h2 id="faq-title" className="mb-3 text-lg font-bold text-neutral-950">Questions fréquentes</h2>
        <div className="grid gap-2">
          {FAQ.map((item) => (
            <details key={item.q} className="group rounded-xl border border-neutral-200 bg-white p-4">
              <summary className="cursor-pointer list-none font-semibold text-neutral-950 marker:hidden">{item.q}</summary>
              <p className="mt-2 text-sm leading-6 text-neutral-700">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
