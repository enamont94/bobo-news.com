"use client";

import Link from "next/link";
import { useState } from "react";
import { DashboardIcon, Search } from "@/components/icons";

const navLinks = [
  { href: "/categories", label: "Catégories" },
  { href: "/recherche", label: "Recherche" },
  { href: "/#latest", label: "Dernières actus" },
  { href: "/a-propos", label: "À propos" },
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
    <header className="topbar">
      <div className="container nav">
        <Link className="brand" href="/" onClick={() => setOpen(false)}>
          <img className="brand-mark" src="/logo.jpeg" alt="" />
          <span>BoboNews</span>
        </Link>
        <nav className="nav-links" aria-label="Navigation principale">
          {navLinks.map((item) => (
            <Link key={item.href} href={item.href}>{item.label}</Link>
          ))}
        </nav>
        <div className="nav-actions">
          <Link className="icon-button" href="/recherche" aria-label="Rechercher">
            <Search size={18} />
          </Link>
          <Link className="secondary-button nav-dashboard" href="/dashboard">
            <DashboardIcon size={17} />
            Dashboard
          </Link>
          <button
            className="icon-button mobile-menu-btn"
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
        <nav className="mobile-nav" id="mobile-nav" aria-label="Navigation mobile">
          {navLinks.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </Link>
          ))}
          <Link href="/dashboard" onClick={() => setOpen(false)}>
            <DashboardIcon size={16} />
            Dashboard
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
