"use client";

import Image from "next/image";
import Link from "next/link";

const navLinks = [
  { href: "/categories/france", label: "France" },
  { href: "/categories/international", label: "International" },
  { href: "/categories/tech", label: "Tech" },
  { href: "/categories/sport", label: "Sport" },
  { href: "/categories/politique", label: "Politique" },
  { href: "/categories/science", label: "Science" },
  { href: "/categories/culture", label: "Culture" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-[100] border-b border-[#E5E7EB] bg-white/82 backdrop-blur-[24px]">
      <div className="mx-auto grid h-[72px] max-w-[1440px] grid-cols-[auto_minmax(0,1fr)] items-center gap-4 px-5 md:px-8">
        <Link
          className="inline-flex items-center gap-3 rounded-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
          href="/"
          aria-label="Bobo News"
        >
          <span className="relative h-12 w-[84px] shrink-0 overflow-hidden bg-white">
            <Image src="/logo.jpeg" alt="" fill priority sizes="84px" className="scale-[1.18] object-contain" />
          </span>
          <span className="text-[18px] font-semibold tracking-[-0.03em] text-[#0F172A]">Bobo News</span>
        </Link>

        <nav className="flex min-w-0 justify-start gap-1 overflow-x-auto lg:justify-center" aria-label="Navigation principale">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="shrink-0 rounded-[14px] px-3 py-2 text-[14px] font-medium text-[#475569] transition duration-200 hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
