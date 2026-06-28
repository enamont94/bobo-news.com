import Link from "next/link";
import { DashboardIcon, SimpleIcon } from "@/components/icons";

const nav = [
  { href: "/admin", label: "Articles", icon: SimpleIcon },
  { href: "/analytics", label: "Analytics", icon: SimpleIcon },
  { href: "/categories", label: "Rubriques", icon: DashboardIcon },
  { href: "/contact", label: "Contact", icon: SimpleIcon },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <Link className="brand" href="/">
          <img className="brand-mark" src="/logo.jpeg" alt="" />
          <span>BoboNews</span>
        </Link>
        <nav className="side-nav" aria-label="Navigation dashboard">
          {nav.map((item, index) => {
            const Icon = item.icon;
            return (
              <Link className={index === 0 ? "active" : ""} href={item.href} key={item.href}>
                <Icon size={17} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="dashboard-main">{children}</main>
    </div>
  );
}
