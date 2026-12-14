import Link from "next/link";
import { Megaphone } from "lucide-react";
import { AnalyticsBeacon } from "@/components/analytics/analytics-beacon";
import { getPublicAdSlot } from "@/services/ads.service";
import { BoboProdInline } from "@/components/ads/bobo-prod-sponsor";
import type { AdSlotFormat, AdSlotName } from "@/lib/types";
import { cn } from "@/lib/utils";

type AdSlotProps = {
  slot: AdSlotName;
  pagePath: string;
  articleSlug?: string;
  format?: AdSlotFormat;
  label?: string;
  active?: boolean;
  imageUrl?: string;
  linkUrl?: string;
  className?: string;
  /**
   * Que afficher si l'emplacement n'est pas vendu. Par défaut UNSOLD_AD_FALLBACK.
   */
  fallback?: "house" | "none" | "partner";
};

/**
 * Rendu des emplacements non vendus : « house » affiche l'encart « Votre marque
 * ici » (zones visibles et commercialisables), « none » les masque entièrement.
 */
const UNSOLD_AD_FALLBACK: NonNullable<AdSlotProps["fallback"]> = "house";

const formatClassName: Record<AdSlotFormat, string> = {
  leaderboard: "min-h-16",
  large_banner: "min-h-28",
  medium_rectangle: "min-h-48",
  mobile_banner: "min-h-20",
  inline: "min-h-20",
  banner: "min-h-16",
  rectangle: "min-h-48",
  sidebar: "min-h-64",
};

export async function AdSlot({ slot, pagePath, articleSlug, format, label, active, imageUrl, linkUrl, className, fallback = UNSOLD_AD_FALLBACK }: AdSlotProps) {
  const config = await getPublicAdSlot(slot);
  const resolvedFormat = format ?? config.format;
  const resolvedLabel = label ?? config.label;
  const resolvedMediaUrl = imageUrl ?? config.mediaUrl ?? config.imageUrl;
  const resolvedTargetUrl = linkUrl ?? config.targetUrl ?? config.linkUrl;
  const isActive = (active ?? config.active) && Boolean(resolvedMediaUrl && resolvedTargetUrl);
  const isSidebar = slot.toLowerCase().includes("sidebar");

  // Emplacement libre : on affiche une offre « Annoncez ici » plutôt qu'un vide,
  // pour rendre les sections publicitaires visibles et commercialisables.
  if (!isActive) {
    if (fallback === "none") return null;
    // Emplacement non vendu : création du partenaire actuel (Bobo Prod).
    if (fallback === "partner") return <div className={className}><BoboProdInline placement={slot.replace(/_/g, "-")} pagePath={pagePath} articleSlug={articleSlug} /></div>;
    return <HouseAd slot={slot} compact={!isSidebar} tall={config.height > 300} className={className} />;
  }
  const resolvedAlt = config.altText ?? resolvedLabel;
  const aspectRatio = config.aspectRatio?.replace(" / ", "/") ?? `${config.width}/${config.height}`;
  const displayText = [config.partnerName, resolvedLabel].filter(Boolean).join(" - ") || resolvedLabel;

  const isTall = config.height > 300;
  const maxHClass = isTall ? "max-h-[600px]" : isSidebar ? "max-h-[300px]" : "max-h-[150px] md:max-h-[220px]";
  const resolvedMaxHeight = isTall ? "600px" : isSidebar ? "300px" : "220px";

  const content = (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden border border-neutral-200 bg-neutral-50 px-4 py-3 text-center text-xs font-medium uppercase tracking-wide text-neutral-500",
        formatClassName[resolvedFormat],
        maxHClass,
        className,
      )}
      style={{ aspectRatio, maxHeight: resolvedMaxHeight }}
      aria-label={`Emplacement publicitaire ${slot}`}
    >
      {isActive && resolvedMediaUrl ? (
        <div className="absolute inset-0 h-full w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={resolvedMediaUrl} alt={resolvedAlt} width={config.width} height={config.height} className="h-full w-full object-cover object-center" loading="lazy" />
        </div>
      ) : (
        <div className="flex min-h-full w-full items-center justify-center">
          <span className="max-w-[24ch] text-balance">{displayText}</span>
        </div>
      )}
    </div>
  );

  return (
    <aside className={cn("relative", formatClassName[resolvedFormat], maxHClass, className)}>
      <span className="absolute right-1 top-1 z-10 bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-neutral-500">Publicité</span>
      {isActive && resolvedTargetUrl ? (
        <a
          href={buildAdClickHref({
            slot,
            pagePath,
            articleSlug,
          })}
          target="_blank"
          rel="sponsored noopener noreferrer"
          aria-label={resolvedLabel}
          className="block h-full w-full"
        >
          {content}
        </a>
      ) : (
        content
      )}
      {isActive ? <AnalyticsBeacon eventType="impression" pagePath={pagePath} articleSlug={articleSlug} slotId={slot} targetUrl={resolvedTargetUrl} /> : null}
    </aside>
  );
}

function buildAdClickHref({
  slot,
  pagePath,
  articleSlug,
}: {
  slot: AdSlotName;
  pagePath: string;
  articleSlug?: string;
}) {
  const url = new URL("/api/ads/click", "http://bobo-news.local");
  url.searchParams.set("slotId", slot);
  url.searchParams.set("pagePath", pagePath);
  if (articleSlug) {
    url.searchParams.set("articleSlug", articleSlug);
  }
  return `${url.pathname}?${url.searchParams.toString()}`;
}

function HouseAd({ slot, compact, tall, className }: { slot: AdSlotName; compact: boolean; tall?: boolean; className?: string }) {
  return (
    <aside aria-label="Espace publicitaire disponible" className={cn("ad-house", compact ? "ad-house--banner" : "ad-house--box", tall && "ad-house--tall", className)}>
      <span className="ad-house__tag">Publicité</span>
      <Megaphone aria-hidden="true" className="ad-house__icon" />
      <div className="ad-house__copy">
        <p className="ad-house__title">Votre marque ici</p>
        <p className="ad-house__text">Touchez les lecteurs de Bobo News avec un emplacement visible et mesuré.</p>
      </div>
      <Link href={`/publicite?emplacement=${slot}`} className="ad-house__cta">
        Annoncer sur Bobo News
      </Link>
    </aside>
  );
}
