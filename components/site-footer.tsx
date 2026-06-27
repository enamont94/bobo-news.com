import Link from "next/link";
import Image from "next/image";

const columns = [
  {
    title: "Rubriques",
    links: [
      { label: "France", href: "/categories/france" },
      { label: "International", href: "/categories/international" },
      { label: "Tech & IA", href: "/categories/tech" },
      { label: "Sport", href: "/categories/sport" },
      { label: "Politique", href: "/categories/politique" },
    ],
  },
  {
    title: "Média",
    links: [
      { label: "À propos", href: "/a-propos" },
      { label: "Recherche", href: "/recherche" },
      { label: "Contact", href: "/contact" },
      { label: "Dashboard", href: "/dashboard" },
    ],
  },
  {
    title: "Légal",
    links: [
      { label: "Confidentialité", href: "/politique-confidentialite" },
      { label: "Mentions légales", href: "/mentions-legales" },
      { label: "Plan du site", href: "/plan-du-site" },
      { label: "RSS", href: "/rss.xml" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#0B1220] text-white">
      <div className="mx-auto max-w-[1400px] px-4 py-14 md:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          {/* Brand */}
          <div>
            <Link href="/" className="inline-flex items-center gap-3">
              <Image src="/logo.jpeg" alt="Bobo News" width={36} height={36} className="rounded-xl" />
              <span className="text-[17px] font-[800] tracking-tight text-white">BoboNews</span>
            </Link>
            <p className="mt-4 max-w-[240px] text-[13px] leading-7 text-white/45">
              Plateforme média IA pour produire des contenus fiables, rapides et éditorialement supervisés.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="mb-4 text-[11px] font-[700] uppercase tracking-[0.18em] text-white/35">
                {col.title}
              </h3>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-[13px] font-[500] text-white/55 transition hover:text-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-[12px] text-white/25 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Bobo News. Tous droits réservés.</p>
          <p>Média IA supervisé par la rédaction</p>
        </div>
      </div>
    </footer>
  );
}
