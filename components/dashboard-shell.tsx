import Link from "next/link";
import { DashboardIcon, SimpleIcon } from "@/components/icons";

const nav = [
  { href: "/dashboard", label: "Vue generale", icon: DashboardIcon },
  { href: "/admin", label: "Articles", icon: SimpleIcon },
  { href: "/analytics", label: "Analytics", icon: SimpleIcon },
  { href: "/dashboard#social", label: "Social", icon: SimpleIcon },
  { href: "/dashboard#calendar", label: "Calendrier", icon: SimpleIcon },
  { href: "/dashboard#settings", label: "Sources", icon: SimpleIcon },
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
