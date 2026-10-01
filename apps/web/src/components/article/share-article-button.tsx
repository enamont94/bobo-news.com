"use client";

import { useRef, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

type Props = { title: string; slug: string; excerpt?: string };

export function ShareArticleButton({ title, slug, excerpt }: Props) {
  const url = `https://bobo-news.com/articles/${slug}`;
  const [copied, setCopied] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const resetTimer = useRef<number | null>(null);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setShowLink(false);
      setCopied(true);
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setShowLink(true);
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title, text: excerpt, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copyLink();
  }

  return <div className="article-share" aria-label="Partager l’article">
    <button type="button" onClick={share} className="article-share__primary touch-target"><Share2 aria-hidden="true" size={17} />Partager</button>
    <button type="button" onClick={copyLink} className="article-share__copy touch-target">{copied ? <Check aria-hidden="true" size={17} /> : <Copy aria-hidden="true" size={17} />}{copied ? "Lien copié" : "Copier le lien"}</button>
    {showLink ? <label className="article-share__fallback">Copiez ce lien
      <input type="text" readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
    </label> : null}
    <span className="sr-only" role="status" aria-live="polite">{copied ? "Lien copié dans le presse-papiers" : showLink ? "Sélectionnez le lien à copier" : ""}</span>
  </div>;
}
