import Image from "next/image";
import { PartnerImpression } from "./partner-impression";
import { partnerClickHref } from "@/lib/partners";

const CLIENTS = ["ESSEC", "Banijay", "Orange", "Sénat", "TRT Français", "Loopsider"];

type BoboProdSponsorProps = {
  /** Emplacement (suivi des impressions et des clics). */
  placement?: string;
  pagePath?: string;
  articleSlug?: string;
};

/**
 * Création publicitaire de l'annonceur partenaire Bobo Prod, construite avec
 * sa propre identité (logo, photo de reportage, bleu marine et orange de
 * bobo-prod.com). Une seule section par page, insérée par le layout public.
 * Typographie : celle du site, pour rester cohérent.
 */
export function BoboProdSponsor({ placement = "pied-de-page", pagePath, articleSlug }: BoboProdSponsorProps) {
  return (
    <aside className="sponsor-bobo-prod" aria-label="Publicité Bobo Prod">
      <p className="sponsor-bobo-prod__label">Publicité</p>
      <PartnerImpression slotId={`bobo-prod:${placement}`} articleSlug={articleSlug} />
      <a href={partnerClickHref("bobo-prod", placement, pagePath, articleSlug)} target="_blank" rel="sponsored noopener noreferrer" className="sponsor-bobo-prod__card">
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

/** Version compacte insérée dans le corps de chaque article. */
export function BoboProdInline({ placement = "article-milieu", pagePath, articleSlug }: BoboProdSponsorProps) {
  return (
    <aside className="sponsor-inline" aria-label="Publicité Bobo Prod">
      <PartnerImpression slotId={`bobo-prod:${placement}`} articleSlug={articleSlug} />
      <a href={partnerClickHref("bobo-prod", placement, pagePath, articleSlug)} target="_blank" rel="sponsored noopener noreferrer" className="sponsor-inline__card">
        <span className="sponsor-inline__label">Publicité · Partenaire</span>
        <span className="sponsor-inline__photo">
          <Image src="/ads/bobo-prod/reportage.webp" alt="" fill sizes="(min-width: 768px) 220px, 40vw" />
        </span>
        <span className="sponsor-inline__body">
          <Image className="sponsor-inline__logo" src="/ads/bobo-prod/logo.webp" alt="Bobo Productions" width={360} height={300} />
          <span className="sponsor-inline__title">Votre émission, votre podcast ou votre vidéo, produits de A à Z.</span>
          <span className="sponsor-inline__cta">Découvrir Bobo Prod</span>
        </span>
      </a>
    </aside>
  );
}
