"use client";

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { shareUrl, type ShareNetwork } from "@/lib/social";
import { SocialIcon } from "./social-icon";

const NETWORKS: Array<{ network: ShareNetwork; label: string }> = [
  { network: "facebook", label: "Facebook" },
  { network: "x", label: "X" },
  { network: "linkedin", label: "LinkedIn" },
  { network: "whatsapp", label: "WhatsApp" },
];

/** Boutons de partage : Facebook, X, LinkedIn, WhatsApp, copie du lien et partage natif (mobile). */
export function ShareLinks({ canonical, title, excerpt, compact = false }: { canonical: string; title: string; excerpt?: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(canonical);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* presse-papiers indisponible */
    }
  }

  async function nativeShare() {
    try {
      if (navigator.share) await navigator.share({ title, text: excerpt, url: canonical });
      else await copyLink();
    } catch {
      /* partage annulé */
    }
  }

  return (
    <div className={`share-links${compact ? " share-links--compact" : ""}`}>
      <p className="share-links__label">Partager</p>
      <ul>
        {NETWORKS.map(({ network, label }) => (
          <li key={network}>
            <a className={`share-links__btn share-links__btn--${network}`} href={shareUrl(network, canonical, title)} target="_blank" rel="noopener noreferrer" aria-label={`Partager sur ${label}`} title={label}>
              <SocialIcon platform={network} />
              {compact ? null : <span>{label}</span>}
            </a>
          </li>
        ))}
        <li>
          <button type="button" className="share-links__btn" onClick={() => void copyLink()} aria-label="Copier le lien de l’article" title="Copier le lien">
            {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
            {compact ? null : <span>{copied ? "Lien copié" : "Copier"}</span>}
          </button>
        </li>
        <li className="share-links__native">
          <button type="button" className="share-links__btn" onClick={() => void nativeShare()} aria-label="Autres options de partage" title="Plus">
            <Share2 aria-hidden="true" />
          </button>
        </li>
      </ul>
      <span className="sr-only" aria-live="polite">{copied ? "Lien copié dans le presse-papiers" : ""}</span>
    </div>
  );
}
