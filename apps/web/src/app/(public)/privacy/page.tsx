import { buildPageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { CookiePreferencesForm } from "@/components/consent/cookie-preferences-form";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = buildPageMetadata({ title: "Politique de confidentialité", description: "La politique de confidentialité et de gestion des données personnelles de Bobo News, conformément au RGPD.", path: "/privacy", kicker: "Vos données" });

export default function PrivacyPage() {
  return (
    <Container className="py-[var(--space-page-y)]">
      <article className="mx-auto max-w-3xl space-y-8 text-neutral-800">
        <header className="space-y-4">
          <p className="text-sm font-semibold uppercase tracking-[0.08em] text-neutral-500">Confidentialité</p>
          <h1 className="text-3xl font-bold text-neutral-950 md:text-5xl">Politique de confidentialité</h1>
          <p className="text-lg leading-8">
            Bobo News s&apos;engage à protéger votre vie privée. Cette page détaille la manière dont nous collectons, utilisons, et protégeons vos données personnelles conformément au Règlement Général sur la Protection des Données (RGPD).
          </p>
        </header>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-2xl font-bold text-neutral-950">1. Identité du responsable du traitement</h2>
          <p className="leading-7">
            Le responsable du traitement des données personnelles est :<br />
            <strong>Bobo News</strong> — [À COMPLÉTER : forme juridique, adresse, etc.]
          </p>
        </section>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-2xl font-bold text-neutral-950">2. Contact et DPO / Référent</h2>
          <p className="leading-7">
            Pour toute question relative à vos données personnelles ou pour exercer vos droits, vous pouvez nous contacter par email à l&apos;adresse suivante : <a href="mailto:contact@bobo-news.com" className="font-semibold underline">contact@bobo-news.com</a>.
          </p>
        </section>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-2xl font-bold text-neutral-950">3. Finalités, bases légales et données collectées</h2>
          <p className="leading-7">Nous traitons vos données pour les finalités suivantes :</p>
          <ul className="list-disc pl-6 space-y-2 leading-7">
            <li><strong>Navigation et consultation du site :</strong> Permettre le bon fonctionnement du site. <em>Base légale : Intérêt légitime</em>.</li>
            <li><strong>Mesure d&apos;audience :</strong> Analyser la fréquentation et l&apos;utilisation du site pour l&apos;améliorer. <em>Base légale : Consentement</em>.</li>
            <li><strong>Mesure des clics partenaires :</strong> Suivre les interactions avec nos partenaires. <em>Base légale : Consentement</em>.</li>
            <li><strong>Assistant IA pour les articles :</strong> Fournir des résumés ou explications via l&apos;assistant IA. <em>Base légale : Exécution du service demandé</em>.</li>
            <li><strong>Journaux techniques et sécurité :</strong> Assurer la sécurité du site et détecter les anomalies. <em>Base légale : Intérêt légitime et obligation légale</em>.</li>
          </ul>
        </section>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-2xl font-bold text-neutral-950">4. Catégories de données traitées</h2>
          <p className="leading-7">
            Les données que nous sommes susceptibles de traiter incluent : les pages consultées, des données techniques approximatives (type de navigateur, adresse IP tronquée), les cookies optionnels (si acceptés), ainsi que des données agrégées.
          </p>
        </section>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-2xl font-bold text-neutral-950">5. Destinataires des données</h2>
          <p className="leading-7">Vos données sont susceptibles d&apos;être transmises aux prestataires suivants, agissant en tant que sous-traitants :</p>
          <ul className="list-disc pl-6 space-y-2 leading-7">
            <li><strong>Vercel :</strong> pour l&apos;hébergement du site web.</li>
            <li><strong>Cloudflare :</strong> pour l&apos;infrastructure réseau, la sécurité et la base de données.</li>
            <li><strong>Cloudflare (Workers AI) :</strong> pour l&apos;assistant de lecture. Seuls la question et le texte de l&apos;article sont transmis, sans donnée d&apos;identification.</li>
          </ul>
        </section>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-2xl font-bold text-neutral-950">6. Transferts internationaux de données</h2>
          <p className="leading-7">
            Nos prestataires (Vercel, Cloudflare) sont basés aux États-Unis. Les transferts de données hors de l&apos;Union Européenne sont encadrés par des garanties appropriées, notamment la signature de clauses contractuelles types de la Commission européenne ou des décisions d&apos;adéquation (ex. Data Privacy Framework).
          </p>
        </section>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-2xl font-bold text-neutral-950">7. Durées de conservation</h2>
          <p className="leading-7">Nous conservons vos données uniquement le temps nécessaire aux finalités poursuivies :</p>
          <ul className="list-disc pl-6 space-y-2 leading-7">
            <li><strong>Événements analytics :</strong> 13 mois maximum, puis purge ou agrégation.</li>
            <li><strong>Cookies de session :</strong> 30 minutes.</li>
            <li><strong>Cookies visiteur / consentements :</strong> 13 mois maximum.</li>
            <li><strong>Journaux techniques (logs) :</strong> durée proportionnée et limitée pour la sécurité (généralement quelques mois).</li>
          </ul>
        </section>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-2xl font-bold text-neutral-950">8. Vos droits et leur exercice</h2>
          <p className="leading-7">
            Conformément à la réglementation, vous disposez des droits suivants sur vos données : droit d&apos;accès, de rectification, d&apos;effacement, de limitation du traitement, de portabilité, et d&apos;opposition. Vous avez également le droit de retirer votre consentement à tout moment (voir le formulaire ci-dessous).
          </p>
          <p className="leading-7">
            Pour exercer vos droits, vous pouvez nous écrire par email à : <a href="mailto:contact@bobo-news.com" className="font-semibold underline">contact@bobo-news.com</a>. Nous nous engageons à vous répondre dans un délai d&apos;un mois.
          </p>
          <p className="leading-7">
            Si vous estimez, après nous avoir contactés, que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer" className="font-semibold underline">CNIL</a>.
          </p>
        </section>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-2xl font-bold text-neutral-950">9. Profilage et décision automatisée</h2>
          <p className="leading-7">
            Le traitement de vos données ne donne lieu à aucune prise de décision automatisée affectant les personnes, ni à aucun profilage individuel.
          </p>
        </section>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <h2 className="text-2xl font-bold text-neutral-950">10. Modifications</h2>
          <p className="leading-7">
            Cette politique de confidentialité peut être mise à jour occasionnellement. Toute modification importante sera signalée sur cette page.
          </p>
        </section>

        <section className="space-y-4 border-t border-neutral-200 pt-6">
          <CookiePreferencesForm 
            title="Gérer mes préférences" 
            description="Les cookies nécessaires restent actifs. Les mesures optionnelles peuvent être activées ou retirées à tout moment." 
            submitLabel="Enregistrer mes choix" 
          />
        </section>
      </article>
    </Container>
  );
}
