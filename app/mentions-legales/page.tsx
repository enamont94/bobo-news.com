import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function LegalPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="container simple-page">
        <h1>Mentions legales</h1>
        <p>Editeur : Bobo News. Hebergement, responsable de publication et informations legales a completer.</p>
        <p>Les contenus publies respectent la ligne editoriale et les regles de relecture de Bobo News.</p>
      </main>
      <SiteFooter />
    </div>
  );
}
