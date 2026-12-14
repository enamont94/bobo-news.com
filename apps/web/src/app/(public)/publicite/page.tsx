import { buildPageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import { BarChart3, LayoutTemplate, Mail, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/container";
import { adSlotsList } from "@/data/ad-slots";
import type { AdSlotName } from "@/lib/types";

export const metadata: Metadata = buildPageMetadata({ title: "Annoncer sur Bobo News", description: "Emplacements publicitaires sur Bobo News : formats, positions et mesure d'audience first-party. Contactez la régie.", path: "/publicite", kicker: "Publicité", accent: "#31cdcf" });

const placements: Record<AdSlotName, { title: string; description: string }> = {
  homepage_top: { title: "Bannière d'accueil", description: "Premier écran de la page d'accueil, juste avant la une." },
  homepage_middle: { title: "Grand format d'accueil", description: "Au cœur du fil des dernières publications." },
  homepage_sidebar: { title: "Pavé colonne d'accueil", description: "Colonne « Les plus lus », visible pendant la lecture." },
  category_sidebar: { title: "Pavé rubrique", description: "Ciblage thématique : France, International, Technologie, Sport…" },
  article_top: { title: "Bannière article (haut)", description: "Sous le titre de chaque article." },
  article_middle: { title: "Bannière article (milieu)", description: "Au milieu du texte, au moment de plus forte attention." },
  article_bottom: { title: "Bannière article (fin)", description: "En fin de lecture, avant les articles liés." },
  homepage_after_hero: { title: "Billboard sous la une", description: "Juste après l’article à la une, en plein premier écran de lecture." },
  homepage_sidebar_2: { title: "Grand angle colonne d’accueil", description: "Format 300×600 qui reste visible dans la colonne de droite pendant le défilement (ordinateur)." },
  homepage_in_feed: { title: "Bannière entre les rubriques", description: "Entre les blocs de rubriques de la page d’accueil." },
  homepage_bottom: { title: "Bannière bas d’accueil", description: "En fin de page d’accueil, avant le pied de page." },
  category_top: { title: "Bannière rubrique (haut)", description: "Sous le titre de chaque rubrique." },
  category_in_feed: { title: "Bannière dans le fil de rubrique", description: "Au milieu des dernières publications de la rubrique." },
  category_sidebar_2: { title: "Grand angle rubrique", description: "Format 300×600 qui reste visible dans la colonne de droite des rubriques (ordinateur)." },
  article_middle_2: { title: "Bannière article (deuxième partie)", description: "Dans la deuxième moitié du texte." },
  article_before_related: { title: "Bannière avant les articles liés", description: "Après la lecture, juste avant les recommandations." },
  actualites_top: { title: "Bannière fil d’actualités", description: "En haut de la page Actualités, sous les filtres." },
  actualites_in_feed: { title: "Grand format fil d’actualités", description: "Entre les dernières 24 heures et les articles précédents." },
};

const benefits = [
  { icon: LayoutTemplate, title: "Formats standards IAB", text: "970×250, 970×90, 728×90 et 300×250 : réutilisez vos créations existantes (JPG, PNG, WEBP ou GIF)." },
  { icon: BarChart3, title: "Mesure transparente", text: "Impressions, clics et CTR par emplacement, mesurés par notre propre outil, sans réseau publicitaire tiers." },
  { icon: ShieldCheck, title: "Environnement sûr", text: "Contenus éditoriaux vérifiés, liens sponsorisés signalés, respect du consentement des lecteurs." },
];

export default async function AdvertisePage({ searchParams }: { searchParams: Promise<{ emplacement?: string }> }) {
  const { emplacement } = await searchParams;
  const selected = emplacement && emplacement in placements ? (emplacement as AdSlotName) : undefined;
  const subject = encodeURIComponent(`Publicité Bobo News${selected ? ` - ${placements[selected].title}` : ""}`);

  return (
    <Container className="py-12 md:py-20">
      <div className="mx-auto max-w-5xl space-y-14 text-neutral-800">
        <header className="max-w-3xl space-y-5">
          <p className="text-sm font-semibold uppercase tracking-[0.08em] text-blue-700">Régie Bobo News</p>
          <h1 className="text-4xl font-bold tracking-tight text-neutral-950 md:text-5xl">Faites connaître votre marque auprès de nos lecteurs</h1>
          <p className="text-lg leading-8">
            Bobo News propose des emplacements publicitaires visibles et clairement identifiés, sur la page d&apos;accueil, dans les rubriques et au fil des articles.
          </p>
          <a href={`mailto:contact@bobo-news.com?subject=${subject}`} className="inline-flex items-center gap-2 rounded-full bg-[#0b2f8a] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">
            <Mail aria-hidden="true" className="h-4 w-4" /> Demander une offre
          </a>
        </header>

        <section aria-labelledby="advertise-benefits" className="space-y-6">
          <h2 id="advertise-benefits" className="text-2xl font-bold text-neutral-950">Pourquoi Bobo News</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {benefits.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-neutral-200 bg-white p-5">
                <Icon aria-hidden="true" className="h-6 w-6 text-blue-700" />
                <h3 className="mt-3 font-semibold text-neutral-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-neutral-600">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="advertise-placements" className="space-y-6">
          <h2 id="advertise-placements" className="text-2xl font-bold text-neutral-950">Emplacements disponibles</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {adSlotsList.map((slot) => (
              <div
                key={slot.slot}
                className={`rounded-2xl border p-5 ${slot.slot === selected ? "border-blue-600 bg-blue-50" : "border-neutral-200 bg-white"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-neutral-950">{placements[slot.slot].title}</h3>
                  <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-700">
                    {slot.width}×{slot.height}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-6 text-neutral-600">{placements[slot.slot].description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl bg-[#0b2f8a] px-6 py-10 text-white md:px-10">
          <h2 className="text-2xl font-bold">Parlons de votre campagne</h2>
          <p className="mt-3 max-w-2xl leading-7 text-neutral-300">
            Indiquez l&apos;emplacement souhaité, vos dates et votre lien de destination. Nous revenons vers vous avec une proposition et des statistiques d&apos;audience récentes.
          </p>
          <a href={`mailto:contact@bobo-news.com?subject=${subject}`} className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-neutral-950 hover:bg-blue-100">
            <Mail aria-hidden="true" className="h-4 w-4" /> contact@bobo-news.com
          </a>
        </section>
      </div>
    </Container>
  );
}
