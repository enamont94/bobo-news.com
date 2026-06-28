"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const navLinks = [
  { href: "/categories/france", label: "France" },
  { href: "/categories/international", label: "International" },
  { href: "/categories/tech", label: "Tech" },
  { href: "/categories/sport", label: "Sport" },
  { href: "/categories/politique", label: "Politique" },
  { href: "/categories/science", label: "Science" },
  { href: "/categories/culture", label: "Culture" },
];

function MenuIcon() {
  return (
    <svg aria-hidden="true" fill="none" height={18} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width={18}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" fill="none" height={18} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width={18}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-[100] border-b border-[#E5E7EB] bg-white/82 backdrop-blur-[24px]">
      <div className="mx-auto grid h-[72px] max-w-[1440px] grid-cols-[auto_1fr_auto] items-center gap-4 px-5 md:px-8">
        <Link
          className="inline-flex items-center gap-3 rounded-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
          href="/"
          aria-label="Bobo News"
          onClick={() => setOpen(false)}
        >
          <span className="relative h-12 w-[84px] shrink-0 overflow-hidden bg-white">
            <Image src="/logo.jpeg" alt="" fill priority sizes="84px" className="scale-[1.18] object-contain" />
          </span>
          <span className="text-[18px] font-semibold tracking-[-0.03em] text-[#0F172A]">Bobo News</span>
        </Link>

        <nav className="hidden justify-center gap-1 lg:flex" aria-label="Navigation principale">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-[14px] px-3 py-2 text-[14px] font-medium text-[#475569] transition duration-200 hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center justify-end gap-2">
          <button
            className="grid h-11 w-11 place-items-center rounded-[14px] text-[#0F172A] transition hover:bg-[#F8FAFC] lg:hidden"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen(!open)}
            type="button"
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>
      {open ? (
        <nav className="border-t border-[#E5E7EB] bg-white px-5 py-4 lg:hidden" id="mobile-nav" aria-label="Navigation mobile">
          <div className="grid gap-1">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="rounded-[14px] px-3 py-3 text-[16px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              {item.label}
            </Link>
          ))}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
