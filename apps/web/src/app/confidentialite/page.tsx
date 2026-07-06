import { CookiePreferencesForm } from "@/components/consent/cookie-preferences-form";
import { Container } from "@/components/ui/container";

export const metadata = {
  title: "Politique de confidentialité - Bobo News",
  description: "Comment Bobo News mesure l'audience, gère les cookies et protège les données des visiteurs.",
  openGraph: {
    title: "Politique de confidentialité - Bobo News",
    description: "Comment Bobo News mesure l'audience, gère les cookies et protège les données des visiteurs.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function ConfidentialitePage() {
  return (
    <Container className="py-[var(--space-page-y)]">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-4">
          <p className="text-sm font-semibold uppercase tracking-[0.08em] text-neutral-500">Confidentialité</p>
          <h1 className="text-3xl font-bold leading-tight text-neutral-950 md:text-5xl">Politique de confidentialité</h1>
          <p className="max-w-3xl text-base leading-7 text-neutral-700">
            Bobo News mesure son audience et ses emplacements partenaires avec une solution first-party simple. Nous ne
            déposons pas de cookies analytiques ou publicitaires avant votre choix, et nous ne collectons aucune donnée
            sensible.
          </p>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3">
          <InfoCard title="Quelles données ?" description="Pages consultées, clics partenaires, referrer, UTM, device et navigateur approximatifs si vous consentez." />
          <InfoCard title="Pourquoi ?" description="Mesurer l'audience, comprendre les pages qui performent et améliorer les emplacements partenaires sans profilage abusif." />
          <InfoCard title="Combien de temps ?" description="Les événements bruts sont conservés au maximum 13 mois, puis agrégés ou purgés selon la politique de rétention." />
        </section>

        <section className="border border-neutral-200 bg-white p-4 sm:p-5">
          <CookiePreferencesForm
            title="Gérer mes préférences"
            description="Les cookies nécessaires restent actifs. La mesure d'audience et des clics partenaires sont optionnelles et peuvent être modifiées à tout moment."
            submitLabel="Mettre à jour mes choix"
          />
        </section>

        <section className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <InfoCard
            title="Données non collectées"
            description="Pas de nom, email, téléphone, GPS précis, IP persistée, fingerprinting, sexe ou âge inféré, religion, santé, opinions politiques ou sexualité."
          />
          <InfoCard
            title="Changer d'avis"
            description="Vous pouvez modifier vos préférences à tout moment depuis la bannière cookies ou cette page."
          />
        </section>
      </div>
    </Container>
  );
}

function InfoCard({ title, description }: { title: string; description: string }) {
  return (
    <article className="border border-neutral-200 bg-neutral-50 p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-neutral-950 sm:text-base">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-neutral-700 sm:mt-2">{description}</p>
    </article>
  );
}
