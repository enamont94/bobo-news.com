import { getSocialAccounts } from "@/lib/social";
import { SocialIcon } from "./social-icon";

/** Liens vers les comptes officiels configurés. Rien n'est affiché sans compte configuré. */
export function FollowLinks({ variant = "light", title }: { variant?: "light" | "dark"; title?: string }) {
  const accounts = getSocialAccounts();
  if (!accounts.length) return null;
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
      </ul>
    </div>
  );
}
