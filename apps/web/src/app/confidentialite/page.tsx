import { buildPageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { CookiePreferencesForm } from "@/components/consent/cookie-preferences-form";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = buildPageMetadata({ title: "Politique relative aux cookies", description: "Informations sur les cookies et traceurs utilisés par Bobo News, et gestion de vos préférences.", path: "/confidentialite", kicker: "Cookies" });

export default function ConfidentialitePage() {
  return (
    <Container className="py-[var(--space-page-y)]">
      <div className="mx-auto max-w-4xl space-y-10">
        <header className="space-y-4">
          <p className="text-sm font-semibold uppercase tracking-[0.08em] text-neutral-500">
            Cookies
          </p>
          <h1 className="text-3xl font-bold leading-tight text-neutral-950 md:text-5xl">
            Politique relative aux cookies et traceurs
          </h1>
          <p className="max-w-3xl text-base leading-7 text-neutral-700">
            Bobo News utilise un nombre limité de cookies pour fonctionner et,
            avec votre consentement, pour mesurer son audience et améliorer ses
            emplacements partenaires. Cette page détaille les cookies déposés,
            leurs finalités et les moyens de les gérer.
          </p>
        </header>

        {/* ── Qu'est-ce qu'un cookie ? ── */}
        <section className="space-y-3 border-t border-neutral-200 pt-6">
          <h2 className="text-xl font-bold text-neutral-950">
            Qu&apos;est-ce qu&apos;un cookie&nbsp;?
          </h2>
          <p className="leading-7 text-neutral-700">
            Un cookie est un petit fichier texte déposé sur votre terminal
            (ordinateur, smartphone, tablette) lorsque vous visitez un site web.
            Il permet au site de mémoriser certaines informations relatives à
            votre visite, comme vos préférences de consentement. D&apos;autres
            technologies de stockage (localStorage, sessionStorage) peuvent
            remplir une fonction similaire.
          </p>
        </section>

        {/* ── Mesure d'audience anonyme sans cookie ── */}
        <section className="space-y-3 border-t border-neutral-200 pt-6">
          <h2 className="text-xl font-bold text-neutral-950">
            Mesure d&apos;audience anonyme, sans cookie
          </h2>
          <p className="leading-7 text-neutral-700">
            Pour connaître la fréquentation du site (pages vues, nombre de
            visiteurs présents, impressions et clics sur les encarts de nos
            partenaires), nous comptons les visites de façon anonyme, sans
            déposer de cookie ni lire d&apos;information sur votre appareil. Un
            identifiant temporaire est calculé sur nos serveurs à partir de votre
            adresse IP tronquée et de votre navigateur, avec une clé renouvelée
            chaque jour&nbsp;: il ne permet pas de vous reconnaître d&apos;un jour
            à l&apos;autre et n&apos;est jamais partagé. Ces statistiques sont
            uniquement agrégées et conservées 13 mois au maximum.
          </p>
          <p className="leading-7 text-neutral-700">
            Les cookies d&apos;audience décrits plus bas (identifiant de visiteur
            et de session) ne sont déposés qu&apos;avec votre accord.
          </p>
        </section>

        {/* ── Cookies strictement nécessaires ── */}
        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-xl font-bold text-neutral-950">
            Cookies strictement nécessaires
          </h2>
          <p className="leading-7 text-neutral-700">
            Ces traceurs sont indispensables au fonctionnement du site ou à la
            fourniture du service demandé. Ils ne nécessitent pas votre
            consentement préalable.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left">
                  <th className="py-2 pr-4 font-semibold text-neutral-950">
                    Nom
                  </th>
                  <th className="py-2 pr-4 font-semibold text-neutral-950">
                    Finalité
                  </th>
                  <th className="py-2 pr-4 font-semibold text-neutral-950">
                    Durée
                  </th>
                  <th className="py-2 font-semibold text-neutral-950">
                    Type
                  </th>
                </tr>
              </thead>
              <tbody className="text-neutral-700">
                <tr className="border-b border-neutral-100">
                  <td className="py-2 pr-4 font-mono text-xs">
                    bobo-news-consent-v1
                  </td>
                  <td className="py-2 pr-4">
                    Enregistre vos préférences de consentement
                  </td>
                  <td className="py-2 pr-4">13 mois</td>
                  <td className="py-2">localStorage</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* ── Cookies de mesure d'audience ── */}
        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-xl font-bold text-neutral-950">
            Mesure d&apos;audience{" "}
            <span className="text-sm font-normal text-neutral-500">
              — soumis à votre consentement
            </span>
          </h2>
          <p className="leading-7 text-neutral-700">
            Si vous acceptez, nous utilisons une solution de mesure
            d&apos;audience <strong>first-party</strong> (hébergée sur notre
            propre infrastructure) pour comprendre quelles pages sont
            consultées, d&apos;où proviennent les visiteurs et quels types
            d&apos;appareils sont utilisés. Ces données nous aident à améliorer
            le site. Aucun outil tiers de type Google Analytics, Facebook Pixel
            ou similaire n&apos;est utilisé.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left">
                  <th className="py-2 pr-4 font-semibold text-neutral-950">
                    Nom
                  </th>
                  <th className="py-2 pr-4 font-semibold text-neutral-950">
                    Finalité
                  </th>
                  <th className="py-2 pr-4 font-semibold text-neutral-950">
                    Durée
                  </th>
                  <th className="py-2 font-semibold text-neutral-950">
                    Type
                  </th>
                </tr>
              </thead>
              <tbody className="text-neutral-700">
                <tr className="border-b border-neutral-100">
                  <td className="py-2 pr-4 font-mono text-xs">
                    bobo_news_visitor_id
                  </td>
                  <td className="py-2 pr-4">
                    Identifiant visiteur pseudonyme (UUID)
                  </td>
                  <td className="py-2 pr-4">13 mois</td>
                  <td className="py-2">Cookie HTTP</td>
                </tr>
                <tr className="border-b border-neutral-100">
                  <td className="py-2 pr-4 font-mono text-xs">
                    bobo_news_session_id
                  </td>
                  <td className="py-2 pr-4">
                    Identifiant de session pseudonyme (UUID)
                  </td>
                  <td className="py-2 pr-4">30 minutes</td>
                  <td className="py-2">Cookie HTTP</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-sm leading-6 text-neutral-600">
            Ces cookies ne sont déposés que si vous avez explicitement accepté la
            mesure d&apos;audience. Aucun événement analytique n&apos;est envoyé
            avant votre consentement. Si vous retirez votre consentement, ces
            cookies sont supprimés.
          </p>
        </section>

        {/* ── Mesure des clics partenaires ── */}
        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-xl font-bold text-neutral-950">
            Mesure des clics partenaires{" "}
            <span className="text-sm font-normal text-neutral-500">
              — soumis à votre consentement
            </span>
          </h2>
          <p className="leading-7 text-neutral-700">
            Nous comptons les impressions et les clics sur les emplacements
            partenaires affichés sur le site. Cette mesure utilise les mêmes
            identifiants pseudonymes que la mesure d&apos;audience, uniquement si
            vous avez consenti à cette finalité. Aucun réseau publicitaire tiers
            (Google Ads, Meta Ads, etc.) n&apos;est intégré.
          </p>
        </section>

        {/* ── Cookies tiers ── */}
        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-xl font-bold text-neutral-950">
            Cookies et scripts tiers
          </h2>
          <p className="leading-7 text-neutral-700">
            À la date de mise à jour de cette page, Bobo News
            n&apos;intègre <strong>aucun script tiers</strong> de type Google
            Analytics, Google Tag Manager, Facebook Pixel, widget de réseau
            social ou lecteur vidéo externe qui déposerait des cookies sur votre
            terminal. Les polices de caractères sont chargées en self-hosting
            (Google Fonts via Next.js, sans appel au serveur Google à
            l&apos;exécution).
          </p>
          <p className="text-sm leading-6 text-neutral-600">
            Si cette situation venait à évoluer, cette page serait mise à jour et
            un nouveau consentement serait sollicité pour les finalités
            concernées.
          </p>
        </section>

        {/* ── Comment gérer vos cookies ── */}
        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-xl font-bold text-neutral-950">
            Comment gérer vos cookies
          </h2>
          <div className="space-y-3 leading-7 text-neutral-700">
            <p>
              <strong>Sur Bobo News :</strong> vous pouvez à tout moment
              modifier vos préférences en utilisant le formulaire ci-dessous, le
              bandeau cookies ou le bouton «&nbsp;Gérer les cookies&nbsp;»
              présent dans le pied de page.
            </p>
            <p>
              <strong>Dans votre navigateur :</strong> vous pouvez également
              configurer votre navigateur pour accepter, refuser ou supprimer les
              cookies. Consultez la documentation de votre navigateur pour plus
              d&apos;informations.
            </p>
          </div>
        </section>

        {/* ── Formulaire de préférences ── */}
        <section className="border border-neutral-200 bg-white p-4 sm:p-5">
          <CookiePreferencesForm
            title="Gérer mes préférences"
            description="Les cookies nécessaires restent actifs. La mesure d'audience et des clics partenaires sont optionnelles et peuvent être modifiées à tout moment."
            submitLabel="Mettre à jour mes choix"
          />
        </section>

        {/* ── Informations complémentaires ── */}
        <section className="space-y-3 border-t border-neutral-200 pt-6">
          <h2 className="text-xl font-bold text-neutral-950">
            Informations complémentaires
          </h2>
          <p className="leading-7 text-neutral-700">
            Pour en savoir plus sur la gestion de vos données personnelles,
            consultez notre{" "}
            <Link href="/privacy" className="font-semibold underline underline-offset-4">
              politique de confidentialité
            </Link>
            . Pour toute question, contactez-nous à{" "}
            <a
              href="mailto:contact@bobo-news.com"
              className="font-semibold underline underline-offset-4"
            >
              contact@bobo-news.com
            </a>
            .
          </p>
          <p className="leading-7 text-neutral-700">
            Vous pouvez également consulter le site de la{" "}
            <a
              href="https://www.cnil.fr/fr/cookies-et-autres-traceurs"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4"
            >
              CNIL
            </a>{" "}
            pour plus d&apos;informations sur vos droits en matière de cookies
            et traceurs.
          </p>
        </section>

        <p className="text-xs text-neutral-500">
          Dernière mise à jour : octobre 2026
        </p>
      </div>
    </Container>
  );
}
