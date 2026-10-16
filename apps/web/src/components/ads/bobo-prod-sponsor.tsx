import Image from "next/image";

const BOBO_PROD_URL = "https://bobo-prod.com/?utm_source=bobo-news&utm_medium=display&utm_campaign=partenaire-2026";

const CLIENTS = ["ESSEC", "Banijay", "Orange", "Sénat", "TRT Français", "Loopsider"];

/**
 * Création publicitaire de l'annonceur partenaire Bobo Prod, construite avec
 * sa propre identité (logo, photo de reportage, bleu marine et orange de
 * bobo-prod.com). Une seule section par page, insérée par le layout public.
 * Typographie : celle du site, pour rester cohérent.
 */
export function BoboProdSponsor() {
  return (
    <aside className="sponsor-bobo-prod" aria-label="Publicité Bobo Prod">
      <p className="sponsor-bobo-prod__label">Publicité</p>
      <a href={BOBO_PROD_URL} target="_blank" rel="sponsored noopener noreferrer" className="sponsor-bobo-prod__card">
        <div className="sponsor-bobo-prod__photo">
          <Image src="/ads/bobo-prod/reportage.webp" alt="Journaliste en tournage, micro à la main, face à une caméra" fill sizes="(min-width: 1024px) 45vw, 95vw" />
        </div>
        <div className="sponsor-bobo-prod__body">
          <Image className="sponsor-bobo-prod__logo" src="/ads/bobo-prod/logo.webp" alt="Bobo Productions" width={360} height={300} />
          <p className="sponsor-bobo-prod__title">Votre solution tout-en-un&nbsp;: la production nouvelle génération.</p>
          <p className="sponsor-bobo-prod__text">Émissions TV, radio, podcasts et vidéos d’entreprise, du tournage au montage. Plus de 15 ans de métier et plus de 500 clients.</p>
          <p className="sponsor-bobo-prod__clients">Références&nbsp;: {CLIENTS.join(", ")}.</p>
          <span className="sponsor-bobo-prod__cta">Découvrir Bobo Prod</span>
        </div>
      </a>
    </aside>
  );
}
