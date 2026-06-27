import { Mail } from "@/components/icons";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function ContactPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="container simple-page">
        <span className="tag">Contact</span>
        <h1>Parler a BoboNews</h1>
        <p>Contactez l'equipe pour configurer un media, des sources, une ligne editoriale ou une instance marque blanche.</p>
        <form className="stack">
          <input className="input" placeholder="Nom" />
          <input className="input" type="email" placeholder="Email" />
          <textarea className="input" style={{ minHeight: 140, paddingTop: 14 }} placeholder="Message" />
          <button className="primary-button" type="submit">
            <Mail size={17} />
            Envoyer
          </button>
        </form>
      </main>
      <SiteFooter />
    </div>
  );
}
