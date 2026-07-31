"use client";

import { Bookmark, Check, Share2 } from "lucide-react";
import { useState } from "react";

export function StoryActions({ title, slug }: { title: string; slug: string }) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = `https://bobo-news.com/articles/${slug}`;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch { /* A dismissed native share is not an error. */ }
  }
  return (
    <div className="flex items-center gap-1" aria-label="Actions article">
      <button type="button" className="story-action touch-target" aria-label={saved ? "Retirer des articles sauvegardés" : "Sauvegarder l’article"} aria-pressed={saved} onClick={() => setSaved((value) => !value)}>
        <Bookmark className="h-4 w-4" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
      </button>
      <button type="button" className="story-action touch-target" aria-label={copied ? "Lien copié" : "Partager l’article"} onClick={share}>
        {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  );
}
