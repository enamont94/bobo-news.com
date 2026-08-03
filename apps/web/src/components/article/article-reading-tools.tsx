"use client";

import { Minus, Moon, Play, Plus, Printer, Sun } from "lucide-react";
import { useState } from "react";

export function ArticleReadingTools({ readingTime }: { readingTime: number }) {
  const [dark, setDark] = useState(false);
  const [fontScale, setFontScale] = useState(1);

  function changeFont(delta: number) {
    const next = Math.min(1.16, Math.max(0.92, Number((fontScale + delta).toFixed(2))));
    setFontScale(next);
    document.documentElement.style.setProperty("--article-font-scale", String(next));
  }

  function toggleDark() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("article-reading-dark", next);
  }

  return (
    <div className="article-reading-tools" aria-label="Outils de lecture">
      <span className="article-reading-tools__time"><Play aria-hidden="true" fill="currentColor" /> {readingTime} min de lecture</span>
      <span className="article-reading-tools__divider" aria-hidden="true" />
      <button type="button" onClick={() => changeFont(-0.04)} aria-label="Réduire la taille du texte"><Minus aria-hidden="true" /></button>
      <span className="article-reading-tools__size" aria-hidden="true">Aa</span>
      <button type="button" onClick={() => changeFont(0.04)} aria-label="Augmenter la taille du texte"><Plus aria-hidden="true" /></button>
      <button type="button" onClick={toggleDark} aria-pressed={dark} aria-label={dark ? "Désactiver le mode sombre" : "Activer le mode sombre"}>{dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}</button>
      <button type="button" onClick={() => window.print()} aria-label="Imprimer l'article"><Printer aria-hidden="true" /></button>
    </div>
  );
}
