import Link from "next/link";
import type { ReactNode } from "react";
import { categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";
import { SiteLogo } from "./site-logo";
import { ManageCookiesButton } from "../consent/manage-cookies-button";
import { LiveFollowLinks } from "../social/live-follow-links";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__grid">
        <div className="site-footer__brand">
          <SiteLogo variant="footer" />
          <p className="site-footer__description">L’actualité essentielle, fiable et indépendante. Une rédaction qui privilégie les faits et le contexte.</p>
          <div className="site-footer__follow"><LiveFollowLinks variant="dark" title="Suivez Bobo News" /></div>
        </div>
        <FooterColumn title="Entreprise"><Link href="/a-propos">À propos</Link><Link href="/contact">Contact</Link><Link href="/a-propos">Notre rédaction</Link><Link href="/reportages">Reportages</Link><Link href="/podcasts">Podcasts</Link><Link href="/publicite">Publicité</Link></FooterColumn>
        <FooterColumn title="Catégories">{categories.map((category) => <Link key={category.slug} href={routes.category(category.slug)}>{category.label}</Link>)}</FooterColumn>
        <FooterColumn title="Support"><Link href="/contact">Nous contacter</Link><Link href="/contact">Aide</Link></FooterColumn>
        <FooterColumn title="Légal"><Link href="/mentions-legales">Mentions légales</Link><Link href="/privacy">Confidentialité</Link><Link href="/confidentialite">Cookies</Link><ManageCookiesButton /></FooterColumn>
      </div>
      <p className="site-footer__copyright">© 2026 Bobo News — Tous droits réservés</p>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return <div className="site-footer__column"><h2 className="site-footer__heading">{title}</h2><div className="site-footer__links">{children}</div></div>;
}

