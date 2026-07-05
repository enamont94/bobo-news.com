import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 md:grid-cols-[1.2fr_1fr_1fr_1fr_1fr] lg:px-8">
        <div>
          <Image src="/logo.svg" alt="Bobo News" width={70} height={74} className="h-16 w-auto grayscale" />
          <p className="mt-4 max-w-44 text-sm leading-6 text-neutral-700">{"L'actualité essentielle, fiable et indépendante."}</p>
          <div className="mt-5 flex gap-4 text-neutral-900">
            <span className="text-sm font-semibold" aria-label="Facebook">
              f
            </span>
            <span className="text-sm font-semibold" aria-label="X">
              X
            </span>
            <span className="text-sm font-semibold" aria-label="Instagram">
              IG
            </span>
            <span className="text-sm font-semibold" aria-label="YouTube">
              YT
            </span>
          </div>
        </div>
        <FooterColumn title="Rubriques">
          {categories.map((category) => (
            <Link key={category.slug} href={routes.category(category.slug)}>
              {category.label}
            </Link>
          ))}
        </FooterColumn>
        <FooterColumn title="Services">
          <Link href="/search">Recherche</Link>
          <span>Vidéos</span>
          <span>Podcasts</span>
          <span>Flux RSS</span>
        </FooterColumn>
        <FooterColumn title="Informations">
          <span>À propos</span>
          <span>Contact</span>
          <span>Mentions légales</span>
          <span>Politique de confidentialité</span>
        </FooterColumn>
        <FooterColumn title="Notre réseau">
          <span>Bobo News Afrique</span>
          <span>Bobo News Monde</span>
          <span>Bobo News Économie</span>
        </FooterColumn>
      </div>
      <p className="border-t border-neutral-200 py-4 text-center text-xs text-neutral-600">© 2026 Bobo News - Tous droits réservés</p>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-sm font-semibold text-neutral-950">{title}</h2>
      <div className="mt-4 flex flex-col gap-2 text-sm text-neutral-700">{children}</div>
    </div>
  );
}
