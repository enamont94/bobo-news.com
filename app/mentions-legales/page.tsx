import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function LegalPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="container simple-page">
        <h1>Mentions légales</h1>
        <p>Éditeur : BoboNews. Hébergement, responsable de publication et informations légales à compléter.</p>
        <p>Les contenus générés par IA doivent être contrôlés selon les règles éditoriales configurées par le client.</p>
      </main>
      <SiteFooter />
    </div>
  );
}
