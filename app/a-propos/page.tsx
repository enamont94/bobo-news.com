import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function AboutPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="container simple-page">
        <span className="tag">A propos</span>
        <h1>Un moteur pour medias IA en marque blanche</h1>
        <p>
          BoboNews aide les medias, entreprises, associations et collectivites a produire des contenus fiables plus
          rapidement, avec une ligne editoriale configurable.
        </p>
        <p>
          La vision long terme est de creer de nouveaux medias en quelques minutes en changeant le logo, les couleurs,
          les categories, les sources et les prompts IA.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
