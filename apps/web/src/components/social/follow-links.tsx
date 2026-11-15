import { getSocialAccounts, type SocialAccount } from "@/lib/social";
import { SocialIcon } from "./social-icon";

/**
 * Comptes officiels configurés, plus le flux RSS du site (toujours disponible).
 * Côté serveur, utilisez LiveFollowLinks : il lit les comptes gérés dans l'administration.
 */
export function FollowLinks({ variant = "light", title, accounts = getSocialAccounts() }: { variant?: "light" | "dark"; title?: string; accounts?: SocialAccount[] }) {
  return (
    <div className={`follow-links follow-links--${variant}`}>
      {title ? <p className="follow-links__title">{title}</p> : null}
      <ul>
        {accounts.map((account) => (
          <li key={account.platform}>
            <a href={account.url} target="_blank" rel="me noopener noreferrer" aria-label={`Bobo News sur ${account.label}`} title={account.label}>
              <SocialIcon platform={account.platform} />
            </a>
          </li>
        ))}
        <li>
          <a href="/rss.xml" aria-label="Flux RSS de Bobo News" title="Flux RSS">
            <RssIcon />
          </a>
        </li>
      </ul>
    </div>
  );
}

function RssIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
      <path d="M4 4.44v2.83c7.03 0 12.73 5.7 12.73 12.73h2.83C19.56 11.4 12.6 4.44 4 4.44Zm0 5.66v2.83a7.07 7.07 0 0 1 7.07 7.07h2.83A9.9 9.9 0 0 0 4 10.1Zm2.1 5.7a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2Z" />
    </svg>
  );
}
