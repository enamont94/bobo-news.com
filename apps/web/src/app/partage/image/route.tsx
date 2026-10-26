import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { OG_LOGO_DATA_URL } from "@/lib/og-logo";

/**
 * Image de partage (Open Graph / X) générée en PNG 1200×630 pour chaque page :
 * titre de la page, rubrique et signature Bobo News. Les plateformes (WhatsApp,
 * Facebook, X, LinkedIn, iMessage) n'affichent pas les SVG, d'où ce rendu PNG.
 * Chemin hors /api/ pour rester autorisé par robots.txt (Twitterbot le respecte).
 */
// Police grasse (Instrument Sans Bold, licence OFL) : la police par défaut de
// l'image n'a qu'une graisse normale, trop faible pour un titre de partage.
let boldFont: Promise<Buffer | null> | null = null;
function loadBoldFont() {
  boldFont ??= readFile(join(process.cwd(), "assets/fonts/InstrumentSans-Bold.ttf")).catch(() => null);
  return boldFont;
}

export async function GET(request: Request) {
  const font = await loadBoldFont();
  const { searchParams } = new URL(request.url);
  const title = clean(searchParams.get("title"), 110) || "L’actualité, en clair";
  const kicker = clean(searchParams.get("kicker"), 40) || "Bobo News";
  const accent = /^#[0-9a-f]{6}$/i.test(searchParams.get("accent") ?? "") ? (searchParams.get("accent") as string) : "#dc2626";
  // Formats : lien (1200×630), carré Instagram/LinkedIn (1080×1080), story Instagram/TikTok (1080×1920).
  const format = searchParams.get("format");
  const size = format === "story" ? { width: 1080, height: 1920 } : format === "square" ? { width: 1080, height: 1080 } : { width: 1200, height: 630 };
  const tall = size.height > size.width;
  const base = tall ? 104 : size.height === size.width ? 82 : 80;
  const fontSize = title.length > 70 ? Math.round(base * 0.75) : title.length > 40 ? Math.round(base * 0.86) : base;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: tall ? "140px 88px" : "64px 72px",
          background: "linear-gradient(135deg, #0b1220 0%, #0b2f8a 100%)",
          color: "#ffffff",
          fontFamily: font ? "Instrument Sans" : "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ display: "flex", width: 14, height: 14, borderRadius: 999, background: accent }} />
          <div style={{ display: "flex", fontSize: 28, fontWeight: 800, letterSpacing: 3, textTransform: "uppercase", color: "#cbd5e1" }}>{kicker}</div>
        </div>
        <div style={{ display: "flex", fontSize, fontWeight: 900, lineHeight: 1.05, letterSpacing: -2, maxWidth: 1000 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={OG_LOGO_DATA_URL} width={82} height={90} alt="" />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 34, fontWeight: 900 }}>Bobo News</div>
              <div style={{ display: "flex", fontSize: 22, color: "#93c5fd" }}>Vos informations 7/7 · 24/24</div>
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: "#cbd5e1" }}>bobo-news.com</div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 10, display: "flex", background: accent }} />
      </div>
    ),
    {
      ...size,
      ...(font ? { fonts: [{ name: "Instrument Sans", data: font, weight: 700 as const, style: "normal" as const }] } : {}),
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
    },
  );
}

function clean(value: string | null, max: number) {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
