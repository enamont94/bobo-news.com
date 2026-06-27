import Link from "next/link";
import { DashboardIcon, Search } from "@/components/icons";

export function SiteHeader() {
  return (
    <header className="topbar">
      <div className="container nav">
        <Link className="brand" href="/">
          <img className="brand-mark" src="/logo.jpeg" alt="" />
          <span>BoboNews</span>
        </Link>
        <nav className="nav-links" aria-label="Navigation principale">
          <Link href="/categories">Categories</Link>
          <Link href="/recherche">Search</Link>
          <Link href="/#latest">Latest News</Link>
          <Link href="/a-propos">About</Link>
        </nav>
        <div className="nav-actions">
          <Link className="icon-button" href="/recherche" aria-label="Rechercher">
            <Search size={18} />
          </Link>
          <Link className="secondary-button" href="/dashboard">
            <DashboardIcon size={17} />
            Dashboard
          </Link>
        </div>
      </div>
    </header>
  );
}
