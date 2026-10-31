import type { Metadata } from "next";
import { LoginPanel } from "@/components/auth/login-panel";
import { ADMIN_FALLBACK, resolveAdminPage } from "@/lib/admin-pages";
import { safeAdminRedirect } from "@/lib/admin-session";

const ROBOTS = { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } };

/** Le titre de l'onglet reprend la page demandée (« Connexion – Pilotage »). */
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ next?: string }> }): Promise<Metadata> {
  const { next } = await searchParams;
  const page = next ? resolveAdminPage(safeAdminRedirect(next).split("?")[0]) : ADMIN_FALLBACK;
  return {
    title: { absolute: page === ADMIN_FALLBACK ? "Connexion – Bobo News" : `Connexion – ${page.title} · Bobo News` },
    description: page.description,
    robots: ROBOTS,
  };
}

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; role?: string; email?: string }> }) {
  const { error, next, role, email } = await searchParams;
  const target = safeAdminRedirect(next);
  const page = next && target.startsWith("/admin") ? resolveAdminPage(target.split("?")[0]) : null;

  return (
    <main className="admin-login">
      <LoginPanel initialRole={role === "redacteur" ? "redacteur" : "proprietaire"} next={target} error={error} email={email} destination={page && page !== ADMIN_FALLBACK ? page.title : undefined} />
    </main>
  );
}
