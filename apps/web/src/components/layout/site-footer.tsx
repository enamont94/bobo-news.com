import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, AtSign, Globe2, MessageCircle } from "lucide-react";
import { categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";
import { SiteLogo } from "./site-logo";

export function SiteFooter() {
  return (
    <footer className="site-footer mt-16 border-t border-neutral-200 bg-neutral-950 text-white">
      <div className="site-footer__grid mx-auto grid max-w-[1500px] gap-10 px-[var(--container-pad)] py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(5,1fr)]">
        <div className="site-footer__brand">
          <SiteLogo variant="footer" />
          <p className="mt-5 max-w-xs text-sm leading-6 text-neutral-400">L’actualité essentielle, fiable et indépendante. Une rédaction qui privilégie les faits et le contexte.</p>
          <div className="site-footer__socials mt-6 flex gap-2">
            <a href="https://www.instagram.com" aria-label="Instagram"><Globe2 aria-hidden="true" /></a>
            <a href="https://www.linkedin.com" aria-label="LinkedIn"><MessageCircle aria-hidden="true" /></a>
            <a href="https://twitter.com" aria-label="Twitter"><AtSign aria-hidden="true" /></a>
          </div>
        </div>
        <FooterColumn title="Entreprise"><Link href="/a-propos">À propos</Link><Link href="/contact">Contact</Link><Link href="/a-propos">Notre rédaction</Link></FooterColumn>
        <FooterColumn title="Catégories">{categories.map((category) => <Link key={category.slug} href={routes.category(category.slug)}>{category.label}</Link>)}</FooterColumn>
        <FooterColumn title="Support"><Link href="/contact">Nous contacter</Link><Link href="/contact">Aide</Link><Link href="/#newsletter">Newsletter</Link></FooterColumn>
        <FooterColumn title="Légal"><Link href="/mentions-legales">Mentions légales</Link><Link href="/politique-confidentialite">Confidentialité</Link><Link href="/confidentialite">Cookies</Link></FooterColumn>
        <div className="site-footer__newsletter sm:col-span-2 lg:col-span-1"><h2 className="text-sm font-bold">La newsletter</h2><p className="mt-3 text-sm leading-6 text-neutral-400">Un résumé utile, sans bruit.</p><Link href="/#newsletter" className="site-footer__cta mt-5 inline-flex items-center gap-2">S’inscrire <ArrowUpRight aria-hidden="true" /></Link></div>
      </div>
      <p className="border-t border-neutral-800 px-4 py-5 text-center text-xs text-neutral-500">© 2026 Bobo News — Tous droits réservés</p>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return <div><h2 className="text-sm font-bold">{title}</h2><div className="mt-4 flex flex-col gap-2 text-sm text-neutral-400">{children}</div></div>;
}
