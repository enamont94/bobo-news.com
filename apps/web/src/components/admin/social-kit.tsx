"use client";

import { useState } from "react";
import { Check, Copy, Download, ExternalLink } from "lucide-react";

export type SocialKitItem = {
  id: string;
  title: string;
  url: string;
  publishedAt: string;
  category: string;
  photo?: string;
  visuals: { link: string; square: string; story: string };
  captions: { facebook: string; x: string; linkedin: string; instagram: string; tiktok: string };
};

const NETWORKS: Array<{ key: keyof SocialKitItem["captions"]; label: string; hint: string }> = [
  { key: "facebook", label: "Facebook", hint: "Lien + aperçu automatique" },
  { key: "x", label: "X", hint: "280 caractères" },
  { key: "linkedin", label: "LinkedIn", hint: "Lien + aperçu automatique" },
  { key: "instagram", label: "Instagram", hint: "Visuel carré ou story" },
  { key: "tiktok", label: "TikTok", hint: "Visuel story 9:16" },
];

export function SocialKit({ items }: { items: SocialKitItem[] }) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1800);
    } catch {
      /* presse-papiers indisponible */
    }
  }

  if (!items.length) return <p className="social-kit__empty">Aucun article publié pour l’instant.</p>;

  return (
    <ul className="social-kit">
      {items.map((item) => (
        <li key={item.id} className="social-kit__item">
          <header>
            <p>{item.category} · {item.publishedAt ? new Date(item.publishedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" }) : ""}</p>
            <h2>{item.title}</h2>
            <a href={item.url} target="_blank" rel="noopener noreferrer">Voir l’article <ExternalLink aria-hidden="true" /></a>
          </header>
          <div className="social-kit__visuals">
            <a href={item.visuals.link} target="_blank" rel="noopener noreferrer"><Download aria-hidden="true" /> Lien 1200×630</a>
            <a href={item.visuals.square} target="_blank" rel="noopener noreferrer"><Download aria-hidden="true" /> Carré 1080×1080</a>
            <a href={item.visuals.story} target="_blank" rel="noopener noreferrer"><Download aria-hidden="true" /> Story 1080×1920</a>
            {item.photo ? <a href={item.photo} target="_blank" rel="noopener noreferrer"><Download aria-hidden="true" /> Photo</a> : null}
          </div>
          <div className="social-kit__captions">
            {NETWORKS.map((network) => {
              const key = `${item.id}:${network.key}`;
              return (
                <div key={network.key} className="social-kit__caption">
                  <div>
                    <strong>{network.label}</strong>
                    <span>{network.hint}</span>
                  </div>
                  <p>{item.captions[network.key]}</p>
                  <button type="button" onClick={() => void copy(key, item.captions[network.key])}>
                    {copied === key ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    {copied === key ? "Copié" : "Copier"}
                  </button>
                </div>
              );
            })}
          </div>
        </li>
      ))}
    </ul>
  );
}
