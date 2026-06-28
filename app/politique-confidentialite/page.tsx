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
          préférences éditoriales, configuration de l'edition et données de performance.
        </p>
        <p>
          Les accès sont limités par rôle, les actions sensibles sont journalisées et les données peuvent être exportées
          ou supprimees sur demande.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
