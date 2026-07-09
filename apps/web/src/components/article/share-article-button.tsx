"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

type ShareArticleButtonProps = {
  title: string;
  slug: string;
  excerpt?: string;
};

export function ShareArticleButton({ title, slug, excerpt }: ShareArticleButtonProps) {
  const [copied, setCopied] = useState(false);
  const url = `https://bobo-news.com/articles/${slug}`;

  async function handleShare() {
    setCopied(false);

    try {
      if (navigator.share) {
        await navigator.share({
          title,
          text: excerpt,
          url,
        });
        return;
      }

      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch (clipboardError) {
        console.error("[ShareArticleButton] share failed", clipboardError);
      }
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="touch-target inline-flex items-center gap-2 border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold text-neutral-800 hover:border-neutral-950"
      aria-label="Partager cet article"
    >
      {copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Share2 aria-hidden="true" className="h-4 w-4" />}
      {copied ? "Lien copie" : "Partager"}
    </button>
  );
}
