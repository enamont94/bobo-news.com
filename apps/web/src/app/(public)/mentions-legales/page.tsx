import { buildPageMetadata } from "@/lib/page-metadata";
import { Container } from "@/components/ui/container";
import Link from "next/link";

export const metadata = buildPageMetadata({ title: "Mentions légales", description: "Mentions légales et informations juridiques du site Bobo News.", path: "/mentions-legales", kicker: "Informations légales" });

export default function MentionsLegalesPage() {
  return (
    <Container className="py-[var(--space-page-y)] md:py-20">
      <div className="mx-auto max-w-3xl prose prose-neutral">
        <h1 className="text-3xl font-bold md:text-4xl">Mentions légales</h1>
        <p className="mt-6 text-lg text-neutral-700">
          Les présentes mentions légales fixent les modalités d&apos;utilisation du service web Bobo News.
        </p>

        <h2>Éditeur du site</h2>
        <p>
          Bobo News — [À COMPLÉTER : forme juridique, raison sociale, adresse du siège social, numéro RCS, capital social]
        </p>

        <h2>Directeur de la publication</h2>
        <p>
          [À COMPLÉTER : nom du directeur de publication]
        </p>

        <h2>Hébergement</h2>
        <p>
          Ce site est hébergé par :<br />
          Vercel Inc.<br />
          440 N Barranca Ave #4133<br />
          Covina, CA 91723<br />
          États-Unis<br />
          Site web : <a href="https://vercel.com" target="_blank" rel="noopener noreferrer">https://vercel.com</a>
        </p>

        <h2>Infrastructure complémentaire</h2>
        <p>
          L&apos;infrastructure réseau et de sécurité est fournie par :<br />
          Cloudflare, Inc.<br />
          101 Townsend St<br />
          San Francisco, CA 94107<br />
          États-Unis<br />
          Site web : <a href="https://www.cloudflare.com" target="_blank" rel="noopener noreferrer">https://www.cloudflare.com</a>
        </p>

        <h2>Contact</h2>
        <p>
          Pour toute demande, vous pouvez nous contacter par email à l&apos;adresse suivante : <a href="mailto:contact@bobo-news.com">contact@bobo-news.com</a>
        </p>

        <h2>Propriété intellectuelle</h2>
        <p>
          L&apos;ensemble des contenus (textes, images, vidéos, graphismes, logos, icônes, sons, logiciels) présents sur ce site est la propriété exclusive de Bobo News ou de ses partenaires, et est protégé par le droit d&apos;auteur et la législation sur la propriété intellectuelle. Toute reproduction, représentation, modification, publication, adaptation de tout ou partie des éléments du site, quel que soit le moyen ou le procédé utilisé, est interdite, sauf autorisation écrite préalable.
        </p>

        <h2>Responsabilité</h2>
        <p>
          L&apos;éditeur s&apos;efforce de fournir sur le site des informations aussi précises que possible. Toutefois, il ne pourra être tenu responsable des omissions, des inexactitudes et des carences dans la mise à jour, qu&apos;elles soient de son fait ou du fait des tiers partenaires qui lui fournissent ces informations. L&apos;utilisation des informations et contenus disponibles sur l&apos;ensemble du site ne saurait en aucun cas engager la responsabilité de l&apos;éditeur.
        </p>

        <h2>Données personnelles</h2>
        <p>
          Pour en savoir plus sur la gestion de vos données personnelles et vos droits, veuillez consulter notre <Link href="/privacy">Politique de confidentialité</Link>.
        </p>

        <h2>Cookies</h2>
        <p>
          Pour en savoir plus sur notre utilisation des cookies et modifier vos préférences, veuillez consulter notre page dédiée à la <Link href="/confidentialite">Gestion des cookies et confidentialité</Link>.
        </p>

        <h2>Droit applicable et attribution de juridiction</h2>
        <p>
          Tout litige en relation avec l&apos;utilisation du site Bobo News est soumis au droit français. Il est fait attribution exclusive de juridiction aux tribunaux compétents de Paris.
        </p>
      </div>
    </Container>
  );
}
