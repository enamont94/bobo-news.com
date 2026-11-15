import { buildPageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { LiveFollowLinks } from "@/components/social/live-follow-links";

export const metadata: Metadata = buildPageMetadata({ title: "Contact", description: "Contacter la rédaction de Bobo News pour une question, une correction ou une proposition éditoriale.", path: "/contact", kicker: "Nous écrire" });

export default function ContactPage() {
  return <Container className="py-12 md:py-20"><article className="mx-auto max-w-3xl space-y-6 text-neutral-800"><h1 className="text-3xl font-bold text-neutral-950 md:text-4xl">Contactez-nous</h1><p className="text-lg leading-8">Bobo News est à l&apos;écoute de ses lecteurs, des personnes citées dans nos articles et des professionnels qui souhaitent nous transmettre une information vérifiable. Pour une question générale, une demande de correction, un droit d&apos;accès ou une proposition éditoriale, écrivez à <a className="underline" href="mailto:contact@bobo-news.com">contact@bobo-news.com</a>.</p><p className="leading-7">Indiquez si possible le lien de l&apos;article concerné, le passage à examiner et les éléments qui permettent de vérifier votre demande. La rédaction étudie les signalements avec attention et met à jour une publication lorsque des informations fiables le justifient. Les demandes relatives aux données personnelles sont traitées avec le même contact.</p><p className="leading-7">Pour les questions concernant les cookies ou les données de navigation, consultez aussi notre <Link className="underline" href="/privacy">politique de confidentialité</Link>. Nous ne demandons jamais de mot de passe ni de donnée sensible par email.</p><LiveFollowLinks title="Suivez Bobo News" /></article></Container>;
}
