import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function LegalPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="container simple-page">
        <h1>Mentions legales</h1>
        <p>Editeur : BoboNews. Hebergement, responsable de publication et informations legales a completer.</p>
        <p>Les contenus generes par IA doivent etre controles selon les regles editoriales configurees par le client.</p>
      </main>
      <SiteFooter />
    </div>
  );
}
