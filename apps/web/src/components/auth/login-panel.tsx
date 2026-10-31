"use client";

import { useState } from "react";
import { KeyRound, LockKeyhole, Mail, PenLine } from "lucide-react";

type Role = "proprietaire" | "redacteur";

type LoginPanelProps = {
  initialRole: Role;
  next: string;
  error?: string;
  email?: string;
  /** Page d'administration demandée (lien partagé), affichée sous le titre. */
  destination?: string;
};

/**
 * Connexion unique au back-office : le visiteur indique s'il est propriétaire
 * du site (mot de passe administrateur) ou rédacteur (e-mail + mot de passe).
 */
export function LoginPanel({ initialRole, next, error, email, destination }: LoginPanelProps) {
  const [role, setRole] = useState<Role>(initialRole);

  return (
    <div className="admin-login__card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-mark.png" alt="Bobo News" width={72} height={79} className="admin-login__logo" />
      <h1>Connexion</h1>
      {destination ? <p className="admin-login__destination">pour accéder à <strong>{destination}</strong></p> : null}
      <fieldset className="login-roles">
        <legend>Vous êtes</legend>
        <label className={role === "proprietaire" ? "is-active" : undefined}>
          <input type="radio" name="role" value="proprietaire" checked={role === "proprietaire"} onChange={() => setRole("proprietaire")} />
          <KeyRound aria-hidden="true" className="h-5 w-5" />
          <span>
            <strong>Propriétaire du site</strong>
            <small>Administration complète</small>
          </span>
        </label>
        <label className={role === "redacteur" ? "is-active" : undefined}>
          <input type="radio" name="role" value="redacteur" checked={role === "redacteur"} onChange={() => setRole("redacteur")} />
          <PenLine aria-hidden="true" className="h-5 w-5" />
          <span>
            <strong>Rédacteur</strong>
            <small>Déposer mes articles</small>
          </span>
        </label>
      </fieldset>

      {role === "proprietaire" ? (
        <form action="/api/admin-login" method="post" className="login-form" key="owner">
          <input type="hidden" name="next" value={next} />
          <label htmlFor="admin-password" className="sr-only">
            Mot de passe administrateur
          </label>
          <div className="admin-login__field">
            <LockKeyhole aria-hidden="true" className="h-5 w-5" />
            <input id="admin-password" name="password" type="password" autoComplete="current-password" placeholder="Mot de passe administrateur…" required autoFocus />
          </div>
          {error && initialRole === "proprietaire" ? (
            <p className="admin-login__error" role="alert">
              Mot de passe incorrect. Réessayez.
            </p>
          ) : null}
          <button type="submit">Accéder à l’administration</button>
        </form>
      ) : (
        <form action="/api/writer-login" method="post" className="login-form" key="writer">
          <label htmlFor="writer-email" className="sr-only">
            E-mail
          </label>
          <div className="admin-login__field">
            <Mail aria-hidden="true" className="h-5 w-5" />
            <input id="writer-email" name="email" type="email" autoComplete="username" placeholder="Adresse e-mail…" defaultValue={email} required autoFocus spellCheck={false} />
          </div>
          <label htmlFor="writer-password" className="sr-only">
            Mot de passe
          </label>
          <div className="admin-login__field">
            <LockKeyhole aria-hidden="true" className="h-5 w-5" />
            <input id="writer-password" name="password" type="password" autoComplete="current-password" placeholder="Mot de passe…" required />
          </div>
          {error && initialRole === "redacteur" ? (
            <p className="admin-login__error" role="alert">
              {error === "config" ? "Espace rédacteur indisponible : configuration du serveur incomplète." : "E-mail ou mot de passe incorrect, ou compte désactivé."}
            </p>
          ) : null}
          <button type="submit">Accéder à mon espace</button>
          <p className="login-form__hint">Pas encore de compte ? Le propriétaire du site crée les accès rédacteurs.</p>
        </form>
      )}
    </div>
  );
}
