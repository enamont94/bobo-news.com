import { ArrowUpRight, Camera, Clapperboard, Mic, Sparkles } from "lucide-react";

const BOBO_PROD_URL = "https://bobo-prod.com/?utm_source=bobo-news&utm_medium=display&utm_campaign=partenaire-2026";

const SERVICES = [
  { icon: Clapperboard, label: "Émissions TV & vidéo" },
  { icon: Mic, label: "Radio & podcasts" },
  { icon: Camera, label: "Photo & post-production" },
];

/**
 * Création publicitaire de l'annonceur partenaire Bobo Prod (production
 * audiovisuelle). Une seule section par page, insérée par le layout public.
 */
export function BoboProdSponsor() {
  return (
    <section className="sponsor-bobo-prod" aria-label="Publicité — Bobo Prod">
      <div className="sponsor-bobo-prod__inner">
        <span className="sponsor-bobo-prod__tag">Publicité</span>
        <div className="sponsor-bobo-prod__brand">
          <span className="sponsor-bobo-prod__logo" aria-hidden="true">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="sponsor-bobo-prod__name">
              Bobo Prod<span>.</span>
            </p>
            <p className="sponsor-bobo-prod__baseline">Production audiovisuelle, nouvelle génération</p>
          </div>
        </div>

        <div className="sponsor-bobo-prod__pitch">
          <p className="sponsor-bobo-prod__title">Votre projet mérite une vraie production.</p>
          <p className="sponsor-bobo-prod__text">
            Du script au montage final : studios, tournage et diffusion. Plus de 15 ans d’expérience et 500 clients accompagnés.
          </p>
          <ul className="sponsor-bobo-prod__services">
            {SERVICES.map(({ icon: Icon, label }) => (
              <li key={label}>
                <Icon aria-hidden="true" className="h-4 w-4" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <a href={BOBO_PROD_URL} target="_blank" rel="sponsored noopener noreferrer" className="sponsor-bobo-prod__cta">
          Découvrir Bobo Prod
          <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
        </a>
      </div>
    </section>
  );
}
