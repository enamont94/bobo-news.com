import Image from "next/image";
import type { ReactNode } from "react";
import { partnerClickHref, type PartnerId } from "@/lib/partners";
import { cn } from "@/lib/utils";
import { PartnerImpression } from "./partner-impression";

export type PartnerBannerShape = "banner" | "large" | "box" | "tall";

type Creative = { art: ReactNode; title: ReactNode; lines: string[]; cta: string; label: string };

/**
 * Créations des partenaires. Les textes, chiffres, logos et couleurs viennent
 * de leurs propres sites : ne rien y ajouter qui n'y figure pas.
 */
const CREATIVES: Record<PartnerId, Creative> = {
  "bobo-prod": {
    art: (
      <>
        <Image className="pub__photo" src="/ads/bobo-prod/reportage.webp" alt="" fill sizes="(min-width: 768px) 480px, 45vw" />
        <span className="pub__rec">REC</span>
        <Image className="pub__logo" src="/ads/bobo-prod/logo.webp" alt="" width={360} height={300} />
      </>
    ),
    title: "Votre émission, votre podcast ou votre vidéo, de A à Z.",
    lines: ["Émissions TV, radio, podcasts et vidéos", "Du tournage au montage", "Plus de 15 ans de métier, plus de 500 clients"],
    cta: "Découvrir Bobo Prod",
    label: "Bobo Prod : votre émission, votre podcast ou votre vidéo, produits de A à Z. Découvrir Bobo Prod",
  },
  "je-partage-mon-repas": {
    art: (
      <span className="pub__mark">
        <Image className="pub__rays" src="/ads/je-partage-mon-repas/rays.webp" alt="" width={420} height={420} unoptimized />
        <Image src="/ads/je-partage-mon-repas/logo.webp" alt="" width={420} height={420} unoptimized />
        <Image className="pub__steam" src="/ads/je-partage-mon-repas/steam.webp" alt="" width={420} height={420} unoptimized />
      </span>
    ),
    title: <>Un repas en trop&nbsp;? <em>Quelqu’un l’attend.</em></>,
    lines: ["Offrez un repas à un voisin, tout près de chez vous", "Trouvez un repas gratuitement, dans la dignité", "100 % gratuit, sans justificatif"],
    cta: "Partager un repas",
    label: "Je partage mon repas : un repas en trop ? Quelqu’un l’attend. Gratuit, près de chez vous. Partager un repas",
  },
};

/** Bannière animée d'un partenaire (CSS seul ; figée si le lecteur limite les animations). */
export function PartnerBanner({ partner, shape, placement, pagePath, articleSlug, className }: {
  partner: PartnerId;
  shape: PartnerBannerShape;
  placement: string;
  pagePath: string;
  articleSlug?: string;
  className?: string;
}) {
  const { art, title, lines, cta, label } = CREATIVES[partner];
  return (
    <aside className={className} aria-label="Publicité">
      <div className={cn("pub", `pub--${partner}`, `pub--${shape}`)}>
        <PartnerImpression slotId={`${partner}:${placement}`} articleSlug={articleSlug} />
        <a href={partnerClickHref(partner, placement, pagePath, articleSlug)} target="_blank" rel="sponsored noopener noreferrer" aria-label={label} className="pub__card">
          <span className="pub__tag">Publicité</span>
          <span className="pub__art">{art}</span>
          <span className="pub__body">
            <span className="pub__title">{title}</span>
            <span className="pub__lines">{lines.map((line) => <span key={line}>{line}</span>)}</span>
            <span className="pub__cta">{cta}</span>
          </span>
        </a>
      </div>
    </aside>
  );
}
