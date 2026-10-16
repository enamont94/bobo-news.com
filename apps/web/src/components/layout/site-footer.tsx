import Link from "next/link";
import type { ReactNode } from "react";
import { AtSign, Globe2, MessageCircle } from "lucide-react";
import { categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";
import { SiteLogo } from "./site-logo";
import { ManageCookiesButton } from "../consent/manage-cookies-button";

export function SiteFooter() {
  const configuredSocials: Array<{ url?: string; label: string; icon: ReactNode }> = [
    { url: process.env.NEXT_PUBLIC_INSTAGRAM_URL, label: "Instagram", icon: <Globe2 aria-hidden="true" /> },
    { url: process.env.NEXT_PUBLIC_LINKEDIN_URL, label: "LinkedIn", icon: <MessageCircle aria-hidden="true" /> },
    { url: process.env.NEXT_PUBLIC_X_URL, label: "X", icon: <AtSign aria-hidden="true" /> },
  ];
  const socials = configuredSocials.filter((social): social is { url: string; label: string; icon: ReactNode } => Boolean(social.url && /^https:\/\//.test(social.url)));
  return (
    <footer className="site-footer mt-16 border-t border-neutral-200 bg-neutral-950 text-white">
      <div className="site-footer__grid mx-auto grid max-w-[1500px] gap-10 px-[var(--container-pad)] py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="site-footer__brand">
          <SiteLogo variant="footer" />
          <p className="mt-5 max-w-xs text-sm leading-6 text-neutral-400">L’actualité essentielle, fiable et indépendante. Une rédaction qui privilégie les faits et le contexte.</p>
          {socials.length ? <div className="site-footer__socials mt-6 flex gap-2">
            {socials.map(social => <a key={social.label} href={social.url} aria-label={social.label} rel="me noopener noreferrer">{social.icon}</a>)}
          </div> : null}
        </div>
        <FooterColumn title="Entreprise"><Link href="/a-propos">À propos</Link><Link href="/contact">Contact</Link><Link href="/a-propos">Notre rédaction</Link><Link href="/podcasts">Podcasts</Link><Link href="/publicite">Publicité</Link></FooterColumn>
        <FooterColumn title="Catégories">{categories.map((category) => <Link key={category.slug} href={routes.category(category.slug)}>{category.label}</Link>)}</FooterColumn>
        <FooterColumn title="Support"><Link href="/contact">Nous contacter</Link><Link href="/contact">Aide</Link></FooterColumn>
        <FooterColumn title="Légal"><Link href="/mentions-legales">Mentions légales</Link><Link href="/privacy">Confidentialité</Link><Link href="/confidentialite">Cookies</Link><ManageCookiesButton /></FooterColumn>
      </div>
      <p className="border-t border-neutral-800 px-4 py-5 text-center text-xs text-neutral-500">© 2026 Bobo News — Tous droits réservés</p>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return <div><h2 className="text-sm font-bold">{title}</h2><div className="mt-4 flex flex-col gap-2 text-sm text-neutral-400">{children}</div></div>;
}
