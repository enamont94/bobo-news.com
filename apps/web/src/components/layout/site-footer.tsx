import Link from "next/link";
import type { ReactNode } from "react";
import { categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";
import { SiteLogo } from "./site-logo";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto grid max-w-7xl gap-8 px-[var(--container-pad)] py-[var(--space-xl)] sm:grid-cols-2 md:grid-cols-[1.2fr_1fr_1fr_1fr_1fr]">
        <div>
          <SiteLogo variant="footer" />
          <p className="mt-4 max-w-44 text-[var(--text-sm)] leading-6 text-neutral-700">{"L'actualité essentielle, fiable et indépendante."}</p>
          <div className="mt-5 flex gap-4 text-neutral-900">
            <span className="touch-target inline-flex items-center justify-center text-sm font-semibold" aria-label="Facebook">f</span>
            <span className="touch-target inline-flex items-center justify-center text-sm font-semibold" aria-label="X">X</span>
            <span className="touch-target inline-flex items-center justify-center text-sm font-semibold" aria-label="Instagram">IG</span>
            <span className="touch-target inline-flex items-center justify-center text-sm font-semibold" aria-label="YouTube">YT</span>
          </div>
        </div>
        <FooterColumn title="Rubriques">
          {categories.map((category) => (
            <Link key={category.slug} href={routes.category(category.slug)} className="touch-target inline-flex items-center">
              {category.label}
            </Link>
          ))}
        </FooterColumn>
        <FooterColumn title="Informations">
          <Link href="/a-propos" className="touch-target inline-flex items-center hover:underline">À propos</Link>
          <Link href="/contact" className="touch-target inline-flex items-center hover:underline">Contact</Link>
          <Link href="/mentions-legales" className="touch-target inline-flex items-center hover:underline">Mentions légales</Link>
          <Link href="/politique-confidentialite" className="touch-target inline-flex items-center hover:underline">Politique de confidentialité</Link>
        </FooterColumn>
      </div>
      <p className="border-t border-neutral-200 py-[var(--space-md)] text-center text-[var(--text-xs)] text-neutral-600">© 2026 Bobo News - Tous droits réservés</p>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-[var(--text-sm)] font-semibold text-neutral-950">{title}</h2>
      <div className="mt-4 flex flex-col gap-2 text-[var(--text-sm)] text-neutral-700">{children}</div>
    </div>
  );
}
