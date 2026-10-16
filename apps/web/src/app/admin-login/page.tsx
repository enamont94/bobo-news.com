import type { Metadata } from "next";
import { LockKeyhole } from "lucide-react";
import { safeAdminRedirect } from "@/lib/admin-session";

export const metadata: Metadata = {
  title: "Administration - Bobo News",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;

  return (
    <main className="admin-login">
      <form action="/api/admin-login" method="post" className="admin-login__card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-mark.png" alt="Bobo News" width={72} height={79} className="admin-login__logo" />
        <h1>Espace administrateur</h1>
        <p>Saisissez le mot de passe administrateur pour accéder au back-office.</p>
        <input type="hidden" name="next" value={safeAdminRedirect(next)} />
        <label htmlFor="admin-password" className="sr-only">
          Mot de passe administrateur
        </label>
        <div className="admin-login__field">
          <LockKeyhole aria-hidden="true" className="h-5 w-5" />
          <input id="admin-password" name="password" type="password" autoComplete="current-password" placeholder="Mot de passe…" required autoFocus />
        </div>
        {error ? (
          <p className="admin-login__error" role="alert">
            Mot de passe incorrect. Réessayez.
          </p>
        ) : null}
        <button type="submit">Se connecter</button>
      </form>
    </main>
  );
}
