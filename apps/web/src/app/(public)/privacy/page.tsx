import type { Metadata } from "next";
import Link from "next/link";
import { CookiePreferencesForm } from "@/components/consent/cookie-preferences-form";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Privacy - Bobo News", description: "La politique de confidentialité et les choix de consentement de Bobo News." };

export default function PrivacyPage() {
  return (
    <Container className="py-[var(--space-page-y)]"><article className="mx-auto max-w-3xl space-y-8 text-neutral-800">
      <header className="space-y-4"><p className="text-sm font-semibold uppercase tracking-[0.08em] text-neutral-500">Confidentialité</p><h1 className="text-3xl font-bold text-neutral-950 md:text-5xl">Votre vie privée chez Bobo News</h1><p className="text-lg leading-8">Bobo News limite les données collectées à ce qui est nécessaire au fonctionnement du site, à la mesure d&apos;audience lorsque vous y consentez et à la sécurité. Nous ne vendons pas de profil individuel et ne demandons pas de données sensibles pour consulter les articles.</p></header>
      <section className="space-y-4 border-t border-neutral-200 pt-6"><h2 className="text-2xl font-bold text-neutral-950">Données et finalités</h2><p className="leading-7">Selon votre choix, nous pouvons mesurer les pages consultées, les interactions et des informations techniques approximatives afin de comprendre l&apos;usage du site et d&apos;améliorer l&apos;expérience. Les cookies non nécessaires restent désactivés tant que vous ne les avez pas acceptés. Les événements bruts sont conservés pendant une durée limitée, puis supprimés ou agrégés.</p><p className="leading-7">Nous ne collectons pas volontairement votre nom, votre adresse précise, votre santé, vos opinions politiques ou votre localisation GPS précise pour la lecture des articles. Vous pouvez retirer votre consentement à tout moment depuis le formulaire ci-dessous.</p></section>
      <section className="space-y-4 border-t border-neutral-200 pt-6"><h2 className="text-2xl font-bold text-neutral-950">Vos choix et vos droits</h2><p className="leading-7">Vous pouvez refuser les mesures optionnelles, demander des informations sur les données associées à votre visite ou nous contacter pour une demande de correction ou de suppression. Pour exercer vos droits ou poser une question, utilisez <Link className="underline" href="/contact">la page Contact</Link>.</p><CookiePreferencesForm title="Gérer mes préférences" description="Les cookies nécessaires restent actifs. Les mesures optionnelles peuvent être activées ou retirées à tout moment." submitLabel="Enregistrer mes choix" /></section>
    </article></Container>
  );
}
