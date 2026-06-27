import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <Link className="brand" href="/">
            <img className="brand-mark" src="/logo.jpeg" alt="" />
            <span>BoboNews</span>
          </Link>
          <p>Plateforme media IA pour detecter, rediger, optimiser et distribuer des contenus editoriaux.</p>
        </div>
        <div className="stack">
          <h3>Categories</h3>
          <Link href="/categories">Categories</Link>
          <Link href="/categories/france">France</Link>
          <Link href="/categories/international">International</Link>
          <Link href="/categories/ia">Tech & IA</Link>
          <Link href="/categories/immobilier">Immobilier</Link>
        </div>
        <div className="stack">
          <h3>Company</h3>
          <Link href="/a-propos">A propos</Link>
          <Link href="/recherche">Recherche</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/analytics">API</Link>
        </div>
        <div className="stack">
          <h3>Legal & Media</h3>
          <Link href="/politique-confidentialite">Confidentialite</Link>
          <Link href="/mentions-legales">Mentions legales</Link>
          <Link href="/plan-du-site">Plan du site</Link>
          <Link href="/rss.xml">RSS</Link>
          <Link href="/contact">Advertising</Link>
          <Link href="/contact">Social networks</Link>
        </div>
      </div>
    </footer>
  );
}
