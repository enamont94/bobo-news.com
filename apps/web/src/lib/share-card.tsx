import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { OG_LOGO_DATA_URL } from "@/lib/og-logo";
import { isBrandedVisualUrl } from "@/lib/article-image";

/**
 * Carte de partage 1200×630 d'un article ou d'un épisode : photo principale en
 * plein cadre, titre en grand sur un dégradé bleu marine (lisible même en
 * vignette WhatsApp) et signature Bobo News. Sans photo exploitable, la carte
 * reste sur le fond bleu de la marque.
 */
const SIZE = { width: 1200, height: 630 };
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

let boldFont: Promise<Buffer | null> | null = null;
function loadBoldFont() {
  boldFont ??= readFile(join(process.cwd(), "assets/fonts/InstrumentSans-Bold.ttf")).catch(() => null);
  return boldFont;
}

/** Photo convertie en JPEG 1200×630 (data URL) ; les formats WebP/AVIF ne sont pas lus par le moteur d'image. */
export async function loadSharePhoto(url: string | null | undefined): Promise<string | null> {
  const branded = isBrandedVisualUrl(url);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    const response = await fetch(parsed, { signal: AbortSignal.timeout(5000), next: { revalidate: 86400 } });
    if (!response.ok || !(response.headers.get("content-type") ?? "").startsWith("image/")) return null;
    if (Number(response.headers.get("content-length") ?? 0) > MAX_PHOTO_BYTES) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.byteLength > MAX_PHOTO_BYTES) return null;
    const sharp = (await import("sharp")).default;
    const jpeg = await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize(SIZE.width, SIZE.height, { fit: "cover", position: branded ? "top" : "attention" }).jpeg({ quality: 82 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

function clean(value: string, max: number) {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/**
 * Carte rendue en JPEG optimisé : WhatsApp n'affiche pas l'aperçu d'une image
 * de plus de ~300 Ko, alors qu'un PNG avec photo dépasse 1 Mo.
 */
export async function renderShareCard(input: { title: string; kicker: string; photo: string | null; label?: string; signedPhoto?: boolean }) {
  const png = Buffer.from(await (await buildShareCardImage(input)).arrayBuffer());
  const sharp = (await import("sharp")).default;
  const jpeg = await sharp(png).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}

async function buildShareCardImage({ title, kicker, photo, label, signedPhoto }: { title: string; kicker: string; photo: string | null; label?: string; signedPhoto?: boolean }) {
  // Photo déjà signée (logo en haut à gauche, rubrique en haut à droite) : on
  // n'y superpose pas une seconde signature.
  const showTopRow = !(photo && signedPhoto);
  const font = await loadBoldFont();
  const heading = clean(title, 120);
  const fontSize = heading.length > 90 ? 50 : heading.length > 60 ? 58 : heading.length > 35 ? 66 : 76;

  return new ImageResponse(
    (
      <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", background: "linear-gradient(135deg, #0a1f4f 0%, #0b2f8a 60%, #1d4ed8 100%)", color: "#fff", fontFamily: font ? "Instrument Sans" : "sans-serif" }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendu d'image côté serveur
          <img src={photo} width={SIZE.width} height={SIZE.height} alt="" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        ) : null}
        <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", display: "flex", background: photo ? "linear-gradient(180deg, rgba(10,31,79,0.05) 0%, rgba(10,31,79,0.35) 38%, rgba(10,31,79,0.93) 72%, rgba(10,31,79,0.98) 100%)" : "transparent" }} />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: "44px 60px 50px" }}>
          {showTopRow ? <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 20px 10px 12px", borderRadius: 999, background: "#ffffff", color: "#0b2f8a" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={OG_LOGO_DATA_URL} width={40} height={44} alt="" />
              <div style={{ display: "flex", fontSize: 28, fontWeight: 800 }}>Bobo News</div>
            </div>
            {label ? <div style={{ display: "flex", padding: "10px 20px", borderRadius: 999, background: "#1d4ed8", fontSize: 24, fontWeight: 800 }}>{label}</div> : null}
          </div> : <div style={{ display: "flex" }} />}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 24, fontWeight: 800, letterSpacing: 2.5, textTransform: "uppercase", color: "#bfdbfe" }}>
              <div style={{ display: "flex", width: 34, height: 5, borderRadius: 3, background: "#60a5fa" }} />
              {clean(kicker, 40)}
            </div>
            <div style={{ display: "flex", fontSize, fontWeight: 800, lineHeight: 1.06, letterSpacing: -1.5, maxWidth: 1080, textShadow: photo ? "0 2px 18px rgba(0,0,0,0.35)" : "none" }}>{heading}</div>
            <div style={{ display: "flex", fontSize: 22, fontWeight: 700, color: "#93c5fd" }}>bobo-news.com</div>
          </div>
        </div>
      </div>
    ),
    {
      ...SIZE,
      ...(font ? { fonts: [{ name: "Instrument Sans", data: font, weight: 700 as const, style: "normal" as const }] } : {}),
    },
  );
}
