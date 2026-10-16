import type { Metadata } from "next";
import { LoginPanel } from "@/components/auth/login-panel";
import { safeAdminRedirect } from "@/lib/admin-session";

export const metadata: Metadata = {
  title: "Connexion - Bobo News",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; role?: string; email?: string }> }) {
  const { error, next, role, email } = await searchParams;

  return (
    <main className="admin-login">
      <LoginPanel initialRole={role === "redacteur" ? "redacteur" : "proprietaire"} next={safeAdminRedirect(next)} error={error} email={email} />
    </main>
  );
}
