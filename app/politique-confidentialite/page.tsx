import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function PrivacyPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="container simple-page">
        <h1>Politique de confidentialite</h1>
        <p>
          BoboNews collecte uniquement les informations necessaires au fonctionnement du service : compte utilisateur,
          preferences editoriales, sources configurees et donnees de performance.
        </p>
        <p>
          Les acces sont limites par role, les actions sensibles sont journalisees et les donnees peuvent etre exportees
          ou supprimees sur demande.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
