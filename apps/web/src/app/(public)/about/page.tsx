import { buildPageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = buildPageMetadata({ title: "À propos", description: "La mission, la méthode et les engagements éditoriaux de Bobo News.", path: "/about", kicker: "La rédaction" });

export default function AboutPage() {
  return (
    <Container className="py-[var(--space-page-y)]">
      <article className="mx-auto max-w-3xl space-y-8 text-neutral-800">
        <header className="space-y-4"><p className="text-sm font-semibold uppercase tracking-[0.08em] text-neutral-500">Bobo News</p><h1 className="text-3xl font-bold text-neutral-950 md:text-5xl">Une actualité lisible, vérifiable et utile</h1><p className="text-lg leading-8">Bobo News est un média numérique indépendant qui rassemble l&apos;actualité française et internationale et la remet en contexte. Notre objectif est de permettre à chacun de comprendre rapidement un événement, ses acteurs, ses conséquences possibles et ce qui reste à vérifier.</p></header>
        <section className="space-y-4 border-t border-neutral-200 pt-6"><h2 className="text-2xl font-bold text-neutral-950">Notre méthode</h2><p className="leading-7">La rédaction privilégie les faits attribués, les dates explicites et une séparation claire entre information, réaction et analyse. Les articles sont organisés par rubriques : France, International, Politique, Économie, Tech, Sport, Science et Culture. Lorsqu&apos;une donnée est incertaine ou en attente de confirmation, nous le signalons plutôt que de présenter une hypothèse comme une certitude.</p><p className="leading-7">Nous corrigeons les erreurs identifiées et pouvons mettre à jour un article lorsque de nouveaux éléments fiables apparaissent. Les illustrations servent la compréhension du sujet et ne remplacent pas les informations vérifiables. Pour toute question, demande de correction ou proposition éditoriale, écrivez-nous depuis la page <Link className="underline" href="/contact">Contact</Link>.</p></section>
        <section className="space-y-4 border-t border-neutral-200 pt-6"><h2 className="text-2xl font-bold text-neutral-950">Pour les lecteurs et les agents</h2><p className="leading-7">La page <Link className="underline" href="/sitemap.xml">sitemap</Link> permet de retrouver nos articles publics et <Link className="underline" href="/llms.txt">llms.txt</Link> décrit les usages adaptés pour les assistants. Nous encourageons une lecture attentive des dates, des liens et du contexte avant toute recommandation ou citation.</p></section>
      </article>
    </Container>
  );
}
