"use client";

import { useState, useCallback } from "react";
import Image from "next/image";
import {
  AlertCircle,
  Check,
  Download,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { generateImagePrompt } from "@/lib/ai/image-generation";
import type { ImageStyle, ImageRatio } from "@/lib/ai/image-generation";

/* ── Style options ─────────────────────────────────────────────────────── */
const STYLES: { value: ImageStyle; label: string; emoji: string; desc: string }[] = [
  { value: "media-premium",          label: "Média premium",          emoji: "📰", desc: "Style presse haut de gamme" },
  { value: "photo-realiste",         label: "Photo réaliste",         emoji: "📷", desc: "Photographie documentaire" },
  { value: "bloomberg",              label: "Bloomberg / Le Monde",   emoji: "📊", desc: "Presse économique de référence" },
  { value: "illustration-editoriale",label: "Illustration éditoriale",emoji: "🎨", desc: "Art éditorial graphique" },
  { value: "tech-futuriste",         label: "Tech futuriste",         emoji: "🤖", desc: "Univers numérique et IA" },
  { value: "finance",                label: "Finance",                emoji: "💹", desc: "Marchés et économie" },
  { value: "geopolitique",           label: "Géopolitique",           emoji: "🌍", desc: "Relations internationales" },
  { value: "sport",                  label: "Sport",                  emoji: "⚽", desc: "Action et compétition" },
  { value: "culture",                label: "Culture",                emoji: "🎭", desc: "Arts et société" },
];

const RATIOS: { value: ImageRatio; label: string; desc: string }[] = [
  { value: "16:9", label: "16:9", desc: "Article / Web" },
  { value: "4:5",  label: "4:5",  desc: "Réseaux sociaux" },
  { value: "1:1",  label: "1:1",  desc: "Carré" },
];

type Status = "idle" | "generating" | "success" | "error" | "no-model";

type Props = {
  articleTitle?: string;
  category?: string;
  onUseImage?: (imageUrl: string, altText: string) => void;
  compact?: boolean;
};

export function ImageGenerator({ articleTitle, category, onUseImage, compact = false }: Props) {
  const [prompt, setPrompt] = useState(() =>
    articleTitle ? generateImagePrompt(articleTitle, { style: "media-premium", category }) : ""
  );
  const [style, setStyle] = useState<ImageStyle>("media-premium");
  const [ratio, setRatio] = useState<ImageRatio>("16:9");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [usedPrompt, setUsedPrompt] = useState("");
  const [copied, setCopied] = useState(false);

  /* ── Auto-generate prompt when style changes ─────────────────────────── */
  function handleStyleChange(s: ImageStyle) {
    setStyle(s);
    if (articleTitle) {
      setPrompt(generateImagePrompt(articleTitle, { style: s, category }));
    }
  }

  /* ── Generate ─────────────────────────────────────────────────────────── */
  const generate = useCallback(async () => {
    if (!prompt.trim()) return;
    setStatus("generating");
    setError("");

    try {
      const res = await fetch("/api/image-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim(), style, ratio, category }),
      });

      const data = await res.json() as {
        success: boolean;
        image?: { url: string; altText: string; model: string };
        prompt?: string;
        error?: string;
        fallback?: boolean;
      };

      if (!data.success) {
        setError(data.error ?? "Génération impossible");
        setStatus(data.fallback ? "no-model" : "error");
        return;
      }

      setGeneratedUrl(data.image!.url);
      setAltText(data.image!.altText);
      setUsedPrompt(data.prompt ?? prompt);
      setStatus("success");
    } catch {
      setError("Erreur réseau. Vérifiez votre connexion.");
      setStatus("error");
    }
  }, [prompt, style, ratio, category]);

  /* ── Copy prompt ─────────────────────────────────────────────────────── */
  async function copyPrompt() {
    await navigator.clipboard.writeText(usedPrompt || prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  /* ── Download ─────────────────────────────────────────────────────────── */
  async function downloadImage() {
    if (!generatedUrl || generatedUrl.startsWith("data:")) {
      const a = document.createElement("a");
      a.href = generatedUrl;
      a.download = `bobo-news-${Date.now()}.webp`;
      a.click();
      return;
    }
    try {
      const res = await fetch(generatedUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bobo-news-${Date.now()}.webp`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.open(generatedUrl, "_blank");
    }
  }

  const isLoading = status === "generating";

  return (
    <div className={`rounded-[22px] border border-[#E5E7EB] bg-white shadow-[0_2px_8px_rgba(15,23,42,.04)] ${compact ? "p-5" : "p-7"}`}>
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED]">
          <Wand2 size={18} className="text-white" />
        </div>
        <div>
          <h3 className="text-[15px] font-[800] text-[#0F172A]">Générateur d'images IA</h3>
          <p className="text-[12px] text-[#94A3B8]">OpenRouter · Images éditoriales</p>
        </div>
      </div>

      <div className="space-y-5">
        {/* Style selector */}
        {!compact && (
          <div>
            <label className="mb-2 block text-[11px] font-[700] uppercase tracking-[0.16em] text-[#94A3B8]">
              Style visuel
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STYLES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => handleStyleChange(s.value)}
                  className={[
                    "flex items-start gap-2 rounded-xl border p-3 text-left transition",
                    style === s.value
                      ? "border-[#2563EB] bg-[#EFF6FF]"
                      : "border-[#E5E7EB] bg-white hover:border-[#2563EB]/40 hover:bg-[#F8FAFC]",
                  ].join(" ")}
                >
                  <span className="text-[18px] leading-none">{s.emoji}</span>
                  <div>
                    <p className="text-[12px] font-[700] text-[#0F172A]">{s.label}</p>
                    <p className="text-[11px] text-[#94A3B8]">{s.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Compact style selector */}
        {compact && (
          <div>
            <label className="mb-2 block text-[11px] font-[700] uppercase tracking-[0.16em] text-[#94A3B8]">
              Style
            </label>
            <div className="flex flex-wrap gap-2">
              {STYLES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => handleStyleChange(s.value)}
                  className={[
                    "rounded-xl border px-3 py-1.5 text-[12px] font-[600] transition",
                    style === s.value
                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                      : "border-[#E5E7EB] text-[#475569] hover:border-[#2563EB]/40",
                  ].join(" ")}
                >
                  {s.emoji} {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Ratio */}
        <div>
          <label className="mb-2 block text-[11px] font-[700] uppercase tracking-[0.16em] text-[#94A3B8]">
            Format
          </label>
          <div className="flex gap-2">
            {RATIOS.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setRatio(r.value)}
                className={[
                  "flex-1 rounded-xl border py-2.5 text-center transition",
                  ratio === r.value
                    ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                    : "border-[#E5E7EB] text-[#475569] hover:border-[#2563EB]/40",
                ].join(" ")}
              >
                <p className="text-[13px] font-[700]">{r.label}</p>
                <p className="text-[11px] text-[#94A3B8]">{r.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Prompt */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-[11px] font-[700] uppercase tracking-[0.16em] text-[#94A3B8]" htmlFor="img-prompt">
              Prompt
            </label>
            {articleTitle && (
              <button
                type="button"
                onClick={() => setPrompt(generateImagePrompt(articleTitle, { style, category }))}
                className="flex items-center gap-1 text-[11px] font-[600] text-[#2563EB] transition hover:text-[#1D4ED8]"
              >
                <Sparkles size={11} />
                Auto depuis le titre
              </button>
            )}
          </div>
          <textarea
            id="img-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            placeholder="Décrivez l'image souhaitée ou utilisez la génération automatique depuis le titre..."
            className="w-full resize-none rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 text-[13px] leading-6 text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition"
          />
          <p className="mt-1.5 text-[11px] text-[#94A3B8]">
            Conseil : sans texte, sans logo, sans personne identifiable, cohérent avec la rubrique.
          </p>
        </div>

        {/* Generate button */}
        <button
          type="button"
          onClick={generate}
          disabled={isLoading || !prompt.trim()}
          className="group flex h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-[14px] font-[700] text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Génération en cours…
            </>
          ) : (
            <>
              <Wand2 size={16} />
              Générer l'image
            </>
          )}
        </button>

        {/* Error / No model */}
        {(status === "error" || status === "no-model") && (
          <div className={`rounded-xl border p-4 ${status === "no-model" ? "border-amber-200 bg-amber-50" : "border-red-100 bg-red-50"}`}>
            <div className="flex gap-3">
              <AlertCircle size={16} className={`mt-0.5 shrink-0 ${status === "no-model" ? "text-amber-600" : "text-red-500"}`} />
              <div>
                <p className={`text-[13px] font-[600] ${status === "no-model" ? "text-amber-800" : "text-red-700"}`}>
                  {error}
                </p>
                {status === "no-model" && (
                  <p className="mt-1 text-[12px] text-amber-600">
                    Vous pouvez importer une image manuellement ou réessayer plus tard.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Result */}
        {status === "success" && generatedUrl && (
          <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-[700] text-[#0F172A]">Image générée</p>
              <button
                type="button"
                onClick={() => { setStatus("idle"); setGeneratedUrl(""); }}
                className="text-[#94A3B8] transition hover:text-[#0F172A]"
                aria-label="Fermer"
              >
                <X size={14} />
              </button>
            </div>

            {/* Preview */}
            <div className={`relative overflow-hidden rounded-xl bg-[#E5E7EB] ${ratio === "16:9" ? "aspect-video" : ratio === "4:5" ? "aspect-[4/5]" : "aspect-square"}`}>
              <Image
                src={generatedUrl}
                alt={altText}
                fill
                className="object-cover"
                unoptimized
              />
            </div>

            {/* Alt text */}
            <div>
              <label className="mb-1 block text-[11px] font-[600] text-[#94A3B8]">Texte alternatif (SEO)</label>
              <input
                type="text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            {/* Prompt used */}
            <details className="cursor-pointer">
              <summary className="text-[11px] font-[600] text-[#94A3B8] hover:text-[#475569]">
                Voir le prompt utilisé
              </summary>
              <div className="mt-2 flex items-start gap-2 rounded-lg bg-white p-3">
                <p className="flex-1 text-[11px] leading-5 text-[#475569]">{usedPrompt}</p>
                <button
                  type="button"
                  onClick={copyPrompt}
                  className="shrink-0 text-[#2563EB] transition hover:text-[#1D4ED8]"
                  title="Copier le prompt"
                >
                  {copied ? <Check size={13} /> : <ImageIcon size={13} />}
                </button>
              </div>
            </details>

            {/* Actions */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={generate}
                disabled={isLoading}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] text-[12px] font-[600] text-[#475569] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-50"
              >
                <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
                Régénérer
              </button>

              <button
                type="button"
                onClick={downloadImage}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] text-[12px] font-[600] text-[#475569] transition hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <Download size={13} />
                Télécharger
              </button>

              <button
                type="button"
                onClick={() => onUseImage?.(generatedUrl, altText)}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] text-[12px] font-[700] text-white transition hover:bg-[#1D4ED8]"
              >
                <Check size={13} />
                Utiliser
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
