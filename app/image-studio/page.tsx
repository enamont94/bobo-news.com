import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ImageIcon, Layers, Sparkles, Wand2 } from "lucide-react";
import { MediaNavbar } from "@/components/news-home";
import { ImageGenerator } from "@/components/ImageGenerator";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Image Studio — BoboNews",
  description: "Générez des images éditoriales premium via IA pour vos articles BoboNews.",
  robots: { index: false, follow: false },
};

const EXAMPLES = [
  {
    title: "OpenAI dévoile GPT-5 : une nouvelle ère pour l'IA",
    category: "Tech",
  },
  {
    title: "La Bourse de Paris chute après les résultats trimestriels",
    category: "Économie",
  },
  {
    title: "Coupe du Monde 2026 : l'équipe de France se prépare",
    category: "Sport",
  },
  {
    title: "Tensions diplomatiques : le G7 se réunit en urgence",
    category: "Géopolitique",
  },
];

export default function ImageStudioPage() {
  return (
    <>
      <MediaNavbar />
      <main id="main-content" className="min-h-screen bg-[#F8FAFC] pb-20">
        {/* Header */}
        <div className="border-b border-[#E5E7EB] bg-white">
          <div className="mx-auto max-w-[1400px] px-4 py-6 md:px-8">
            <Link
              href="/"
              className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-[600] text-[#94A3B8] transition hover:text-[#0F172A]"
            >
              <ArrowLeft size={13} />
              Accueil
            </Link>
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED]">
                <Wand2 size={22} className="text-white" />
              </div>
              <div>
                <h1 className="text-[28px] font-[800] text-[#0F172A]">Image Studio</h1>
                <p className="text-[14px] text-[#475569]">
                  Génération d'images éditoriales via IA — OpenRouter
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-[1400px] px-4 py-10 md:px-8">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">

            {/* Generator */}
            <div>
              <ImageGenerator
                onUseImage={(url, alt) => {
                  navigator.clipboard.writeText(url).catch(() => {});
                  alert(`URL copiée dans le presse-papier !\n\nAlt : ${alt}\nURL : ${url}`);
                }}
              />
            </div>

            {/* Sidebar — Tips & Examples */}
            <aside className="space-y-6">
              {/* Tips */}
              <div className="rounded-[18px] border border-[#E5E7EB] bg-white p-6 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <div className="mb-4 flex items-center gap-2">
                  <Sparkles size={15} className="text-[#2563EB]" />
                  <h2 className="text-[13px] font-[800] uppercase tracking-[0.16em] text-[#0F172A]">
                    Bonnes pratiques
                  </h2>
                </div>
                <ul className="space-y-3">
                  {[
                    "Toujours préciser le style visuel avant de générer",
                    "Éviter les personnes identifiables dans le prompt",
                    "Jamais de texte ou logo dans l'image",
                    "Ratio 16:9 pour les articles web",
                    "Ratio 4:5 pour Instagram / réseaux sociaux",
                    "L'image ne doit jamais sembler IA générique",
                    "Régénérer jusqu'à 3× avant de changer le prompt",
                  ].map((tip) => (
                    <li key={tip} className="flex items-start gap-2 text-[13px] text-[#475569]">
                      <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Constraints */}
              <div className="rounded-[18px] border border-amber-100 bg-amber-50 p-6">
                <h2 className="mb-3 text-[13px] font-[800] text-amber-800">Contraintes éditoriales</h2>
                <ul className="space-y-2">
                  {[
                    "Sans texte intégré",
                    "Sans logo ni marque",
                    "Sans personne identifiable",
                    "Sans contenu sensationnaliste",
                    "Cohérente avec la rubrique",
                    "Haute crédibilité journalistique",
                  ].map((c) => (
                    <li key={c} className="text-[12px] font-[600] text-amber-700">
                      ✓ {c}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Model info */}
              <div className="rounded-[18px] border border-[#E5E7EB] bg-white p-6 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <div className="mb-3 flex items-center gap-2">
                  <Layers size={14} className="text-[#2563EB]" />
                  <h2 className="text-[13px] font-[800] uppercase tracking-[0.16em] text-[#0F172A]">
                    Modèle utilisé
                  </h2>
                </div>
                <p className="text-[12px] text-[#475569]">
                  <strong className="text-[#0F172A]">FLUX Schnell (gratuit)</strong> via OpenRouter.
                  Fallback automatique si le modèle gratuit est indisponible.
                </p>
                <div className="mt-3 rounded-lg bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-[600] text-[#94A3B8]">Variable d'env.</p>
                  <code className="text-[11px] text-[#2563EB]">OPENROUTER_IMAGE_MODEL</code>
                </div>
              </div>
            </aside>
          </div>

          {/* Example prompts */}
          <section className="mt-12">
            <div className="mb-6 border-b-2 border-[#0F172A] pb-3">
              <p className="text-[11px] font-[800] uppercase tracking-[0.24em] text-[#2563EB]">Exemples</p>
              <h2 className="mt-0.5 text-[22px] font-[800] text-[#0F172A]">
                Titres d'articles → prompts automatiques
              </h2>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {EXAMPLES.map((ex) => (
                <div
                  key={ex.title}
                  className="rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]"
                >
                  <div className="mb-2 flex items-center gap-2">
                    <ImageIcon size={14} className="text-[#2563EB]" />
                    <span className="text-[11px] font-[700] uppercase tracking-[0.14em] text-[#2563EB]">
                      {ex.category}
                    </span>
                  </div>
                  <p className="mb-3 text-[14px] font-[700] text-[#0F172A]">{ex.title}</p>
                  <ImageGeneratorExample title={ex.title} category={ex.category} />
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function ImageGeneratorExample({ title, category }: { title: string; category: string }) {
  // Server-side prompt preview (no button — static display)
  // We import the pure function — no API call here
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { generateImagePrompt } = require("@/lib/ai/image-generation") as typeof import("@/lib/ai/image-generation");
  const prompt = generateImagePrompt(title, { style: "media-premium", category });

  return (
    <details className="cursor-pointer">
      <summary className="text-[12px] font-[600] text-[#94A3B8] hover:text-[#475569]">
        Voir le prompt généré automatiquement →
      </summary>
      <p className="mt-2 rounded-lg bg-[#F8FAFC] p-3 text-[11px] leading-5 text-[#475569]">
        {prompt}
      </p>
    </details>
  );
}
