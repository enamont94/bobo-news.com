import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function AboutPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="container simple-page">
        <span className="tag">A propos</span>
        <h1>Un moteur pour médias IA en marque blanche</h1>
        <p>
          BoboNews aide les médias, entreprises, associations et collectivités à produire des contenus fiables plus
          rapidement, avec une ligne éditoriale configurable.
        </p>
        <p>
          La vision long terme est de créer de nouveaux médias en quelques minutes en changeant le logo, les couleurs,
          les catégories, les sources et les prompts IA.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
